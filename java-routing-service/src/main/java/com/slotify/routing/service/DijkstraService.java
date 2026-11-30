
package com.slotify.routing.service;

import com.slotify.routing.dto.RouteRequest;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class DijkstraService {

    public record PathResult(
            List<String> nodeIds,
            List<RouteRequest.RoadNode> nodes,
            double distance
    ) {}

    public record NearestResult(
            RouteRequest.ParkingTarget nearestSlot,
            PathResult path
    ) {}

    private record Neighbor(String nodeId, double weight) {}

    private record QueueEntry(String nodeId, double distance) {}

    private record GraphResult(
            Map<String, Double> distances,
            Map<String, String> previous
    ) {}

    public NearestResult findNearest(
            RouteRequest request
    ) {
        validateRequest(request);

        GraphResult result = runDijkstra(request);

        RouteRequest.ParkingTarget nearestSlot = null;
        double shortestDistance = Double.POSITIVE_INFINITY;

        for (RouteRequest.ParkingTarget target : request.targets()) {

            if (target == null || target.roadNodeId() == null) {
                continue;
            }

            double distance = result.distances()
                    .getOrDefault(
                            target.roadNodeId(),
                            Double.POSITIVE_INFINITY
                    );

            if (distance < shortestDistance) {
                shortestDistance = distance;
                nearestSlot = target;
            }
        }

        if (nearestSlot == null ||
                !Double.isFinite(shortestDistance)) {
            throw new IllegalArgumentException(
                    "No available parking space is reachable from this gate."
            );
        }

        PathResult path = reconstructPath(
                request,
                result,
                request.startNodeId(),
                nearestSlot.roadNodeId()
        );

        return new NearestResult(nearestSlot, path);
    }

    public PathResult findPath(
            RouteRequest request
    ) {
        validateRequest(request);

        if (request.targetNodeId() == null ||
                request.targetNodeId().isBlank()) {
            throw new IllegalArgumentException(
                    "Target road node is required."
            );
        }

        GraphResult result = runDijkstra(request);

        double distance = result.distances()
                .getOrDefault(
                        request.targetNodeId(),
                        Double.POSITIVE_INFINITY
                );

        if (!Double.isFinite(distance)) {
            throw new IllegalArgumentException(
                    "No route exists between the selected nodes."
            );
        }

        return reconstructPath(
                request,
                result,
                request.startNodeId(),
                request.targetNodeId()
        );
    }

    private GraphResult runDijkstra(RouteRequest request) {

        Map<String, RouteRequest.RoadNode> nodeMap =
                new HashMap<>();

        Map<String, List<Neighbor>> graph =
                new HashMap<>();

        for (RouteRequest.RoadNode node : request.nodes()) {
            nodeMap.put(node.id(), node);
            graph.put(node.id(), new ArrayList<>());
        }

        for (RouteRequest.RoadEdge edge : request.edges()) {

            RouteRequest.RoadNode from =
                    nodeMap.get(edge.from());

            RouteRequest.RoadNode to =
                    nodeMap.get(edge.to());

            if (from == null || to == null) {
                throw new IllegalArgumentException(
                        "Road connection references an unknown node."
                );
            }

            double weight;

            if (edge.distance() != null) {
                weight = edge.distance();
            } else {
                weight = Math.hypot(
                        to.x() - from.x(),
                        to.y() - from.y()
                );
            }

            if (!Double.isFinite(weight) || weight <= 0) {
                throw new IllegalArgumentException(
                        "Road distances must be positive and finite."
                );
            }

            graph.get(edge.from()).add(
                    new Neighbor(edge.to(), weight)
            );

            if (!Boolean.FALSE.equals(edge.bidirectional())) {
                graph.get(edge.to()).add(
                        new Neighbor(edge.from(), weight)
                );
            }
        }

        Map<String, Double> distances = new HashMap<>();
        Map<String, String> previous = new HashMap<>();

        for (String nodeId : graph.keySet()) {
            distances.put(nodeId, Double.POSITIVE_INFINITY);
        }

        distances.put(request.startNodeId(), 0.0);

        PriorityQueue<QueueEntry> queue =
                new PriorityQueue<>(
                        Comparator.comparingDouble(QueueEntry::distance)
                );

        queue.offer(
                new QueueEntry(request.startNodeId(), 0.0)
        );

        while (!queue.isEmpty()) {

            QueueEntry current = queue.poll();

            String currentId = current.nodeId();

            if (current.distance() >
                    distances.get(currentId)) {
                continue;
            }

            for (Neighbor neighbor :
                    graph.getOrDefault(currentId, List.of())) {

                double newDistance =
                        current.distance() + neighbor.weight();

                if (newDistance <
                        distances.get(neighbor.nodeId())) {

                    distances.put(
                            neighbor.nodeId(),
                            newDistance
                    );

                    previous.put(
                            neighbor.nodeId(),
                            currentId
                    );

                    queue.offer(
                            new QueueEntry(
                                    neighbor.nodeId(),
                                    newDistance
                            )
                    );
                }
            }
        }

        return new GraphResult(distances, previous);
    }

    private PathResult reconstructPath(
            RouteRequest request,
            GraphResult result,
            String startId,
            String targetId
    ) {

        Map<String, RouteRequest.RoadNode> nodeMap =
                new HashMap<>();

        for (RouteRequest.RoadNode node : request.nodes()) {
            nodeMap.put(node.id(), node);
        }

        List<String> path = new ArrayList<>();

        String current = targetId;

        while (current != null) {

            path.add(current);

            if (current.equals(startId)) {
                break;
            }

            current = result.previous().get(current);
        }

        if (path.isEmpty() ||
                !path.get(path.size() - 1).equals(startId)) {
            throw new IllegalArgumentException(
                    "Unable to reconstruct the requested route."
            );
        }

        Collections.reverse(path);

        List<RouteRequest.RoadNode> pathNodes =
                path.stream()
                        .map(nodeMap::get)
                        .toList();

        return new PathResult(
                path,
                pathNodes,
                result.distances().get(targetId)
        );
    }

    private void validateRequest(RouteRequest request) {

        if (request == null ||
                request.startNodeId() == null ||
                request.startNodeId().isBlank() ||
                request.nodes() == null ||
                request.nodes().isEmpty() ||
                request.edges() == null) {

            throw new IllegalArgumentException(
                    "A starting node, road nodes and road connections are required."
            );
        }

        Set<String> nodeIds = new HashSet<>();

        for (RouteRequest.RoadNode node : request.nodes()) {

            if (node == null ||
                    node.id() == null ||
                    node.id().isBlank() ||
                    !Double.isFinite(node.x()) ||
                    !Double.isFinite(node.y()) ||
                    !nodeIds.add(node.id())) {

                throw new IllegalArgumentException(
                        "Invalid or duplicate road node."
                );
            }
        }

        if (!nodeIds.contains(request.startNodeId())) {
            throw new IllegalArgumentException(
                    "Starting road node does not exist."
            );
        }

        if (request.targets() != null) {
            for (RouteRequest.ParkingTarget target :
                    request.targets()) {

                if (target != null &&
                        !nodeIds.contains(target.roadNodeId())) {
                    throw new IllegalArgumentException(
                            "A parking target references an unknown road node."
                    );
                }
            }
        }
    }
}


package com.slotify.routing.dto;

import java.util.List;

public record RouteRequest(
        String startNodeId,
        String targetNodeId,
        List<RoadNode> nodes,
        List<RoadEdge> edges,
        List<ParkingTarget> targets
) {

    public record RoadNode(
            String id,
            double x,
            double y
    ) {}

    public record RoadEdge(
            String from,
            String to,
            Double distance,
            Boolean bidirectional
    ) {}

    public record ParkingTarget(
            String slotNumber,
            String roadNodeId
    ) {}
}

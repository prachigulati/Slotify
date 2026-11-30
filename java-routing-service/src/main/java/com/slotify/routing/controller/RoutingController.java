
package com.slotify.routing.controller;

import com.slotify.routing.dto.RouteRequest;
import com.slotify.routing.service.DijkstraService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/routing")
@CrossOrigin(origins = "http://localhost:5173")
public class RoutingController {

    private final DijkstraService dijkstraService;

    public RoutingController(DijkstraService dijkstraService) {
        this.dijkstraService = dijkstraService;
    }

    @PostMapping("/nearest")
    public ResponseEntity<?> findNearest(
            @RequestBody RouteRequest request
    ) {
        try {
            return ResponseEntity.ok(
                    dijkstraService.findNearest(request)
            );
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", error.getMessage())
            );
        }
    }

    @PostMapping("/path")
    public ResponseEntity<?> findPath(
            @RequestBody RouteRequest request
    ) {
        try {
            return ResponseEntity.ok(
                    dijkstraService.findPath(request)
            );
        } catch (IllegalArgumentException error) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", error.getMessage())
            );
        }
    }
}

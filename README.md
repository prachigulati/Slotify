# Slotify — Smart Parking Management System

Slotify is a full-stack smart parking management application that helps users find and reserve parking spaces for a selected date and time. It combines a React-based interface, a Node.js/Express API, MongoDB persistence, and a Java Spring Boot routing service that uses Dijkstra's shortest-path algorithm to guide users through the parking area.

> **Project status:** The parking dashboard, time-based availability flow, interactive parking map, and Java-backed route calculation are integrated.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Running the Application](#running-the-application)
- [How Parking Availability Works](#how-parking-availability-works)
- [How Route Finding Works](#how-route-finding-works)
- [API Overview](#api-overview)
- [Parking Layout Data](#parking-layout-data)
- [Troubleshooting](#troubleshooting)
- [Future Enhancements](#future-enhancements)

---

## Overview

Traditional parking applications often display a simple list of parking spaces. Slotify goes a step further by representing a parking facility as an interactive map.

Users can:

1. Select a parking date and time range.
2. View parking spaces that are available for that exact time range.
3. Explore the parking layout, including zones, gates, roads, and individual bays.
4. Select an available bay and continue to the booking flow.
5. Find a route from a selected entrance to a parking bay using the road network.

The system checks booking conflicts against stored reservations rather than relying only on a slot's static status.

---

## Key Features

### User-facing features

- **Time-based availability:** Displays spaces that are available for the selected date, start time, and end time.
- **Interactive parking map:** Visual representation of the parking facility, including parking bays, road paths, zones, and entry gates.
- **Slot selection:** Select an available parking bay directly from the map.
- **Route visualization:** Calculates and displays a path from a selected gate to a parking bay.
- **Booking flow:** Passes the selected slot and time details to the booking page.
- **Map controls:** Includes map navigation and visual status indicators.

### Administration and parking management

- **Parking slot management:** Supports administrative slot creation, updates, and deletion.
- **Parking layout management:** Stores the facility layout, road graph, and gate information.
- **Booking management:** Provides backend support for retrieving and managing bookings.
- **Slot status management:** Supports statuses such as Available, Occupied, and Maintenance.

### Routing

- **Nearest available slot:** Finds a suitable available parking bay from a selected gate.
- **Shortest-path calculation:** Uses Dijkstra's algorithm on the configured parking road graph.
- **Separate routing service:** Routing calculations are handled by a Java Spring Boot service and accessed by the Node.js backend.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Routing service | Java, Spring Boot |
| Pathfinding | Dijkstra's shortest-path algorithm |
| API communication | HTTP, JSON |
| Authentication | JWT-based authentication |
| Development tools | npm, Maven, Postman |

---

## System Architecture

```text
                         ┌─────────────────────────┐
                         │       React + Vite      │
                         │       Frontend          │
                         │                         │
                         │ Dashboard / Parking Map │
                         │ Booking / Admin         │
                         └────────────┬────────────┘
                                      │
                                      │ HTTP requests
                                      ▼
                         ┌─────────────────────────┐
                         │      Node.js API        │
                         │      Express.js         │
                         │                         │
                         │ Authentication          │
                         │ Slot availability       │
                         │ Booking operations      │
                         │ Layout management       │
                         │ Routing proxy           │
                         └───────┬─────────┬───────┘
                                 │         │
                         MongoDB │         │ HTTP routing request
                                 ▼         ▼
                       ┌─────────────┐  ┌──────────────────────┐
                       │  MongoDB    │  │ Java Spring Boot     │
                       │             │  │ Routing Service      │
                       │ Users       │  │                      │
                       │ Slots       │  │ Dijkstra algorithm   │
                       │ Bookings    │  │ Nearest slot         │
                       │ Layout      │  │ Shortest path        │
                       └─────────────┘  └──────────────────────┘
```

The frontend communicates with the Express API. The backend reads and writes application data in MongoDB. When route calculation is needed, the backend sends the parking road graph and route request to the Java service, then returns the result to the frontend.

---

## Project Structure

The project is organized into three main applications:

```text
Slotify/
│
├── frontend/
│   └── src/
│       ├── components/
│       │   └── ParkingMap/
│       │       ├── ParkingMap.jsx
│       │       └── ParkingMap.css
│       └── pages/
│           ├── DashBoard/
│           │   └── Dashboard.jsx
│           ├── Booking/
│           ├── Admin/
│           ├── Login/
│           └── Signup/
│
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Slot.js
│   │   ├── Booking.js
│   │   └── ParkingLayout.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── bookings.js
│   │   ├── slots.js
│   │   └── uploads.js
│   ├── middleware/
│   ├── services/
│   │   └── availabilityService.js
│   └── server.js
│
└── java-routing-service/
    └── src/
        └── main/
            └── java/
                └── com/
                    └── slotify/
                        └── routing/
                            ├── controller/
                            │   └── RoutingController.java
                            └── service/
                                └── DijkstraService.java
```

The structure above highlights the main application areas. Individual filenames and additional folders may differ slightly depending on the current repository.

---

## Prerequisites

Install the following before running Slotify:

- **Node.js and npm** — for the frontend and backend.
- **Java JDK** — Java 17 or later is suitable for the Spring Boot service; the project has also been run with Java 25.
- **Apache Maven** — to build and run the Java routing service.
- **MongoDB** — a local MongoDB instance or a MongoDB Atlas connection.
- **Git** — optional, for cloning and version control.

Check your installations:

```bash
node --version
npm --version
java -version
mvn --version
```

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/prachigulati/Slotify.git
cd Slotify
```

If you already have the project locally, open the `Slotify` project directory in your terminal.

### 2. Install frontend dependencies

```bash
cd frontend
npm install
```

### 3. Install backend dependencies

Open another terminal:

```bash
cd backend
npm install
```

### 4. Configure MongoDB and environment variables

Create or update the backend environment configuration using the variable names expected by the backend source code.

At minimum, configure the MongoDB connection string and the authentication/security secrets required by the application. Do not commit real credentials, API keys, database passwords, or JWT secrets to Git.

The Java routing service URL can be configured with:

```env
JAVA_ROUTING_URL=http://localhost:8080
```

The backend defaults to `http://localhost:8080` if `JAVA_ROUTING_URL` is not set.

Check the existing backend configuration and route files for the exact names of all required environment variables before creating your local `.env` file. Keep secrets in local environment files and add those files to `.gitignore`.

### 5. Check the Java service

The Java service is located in:

```text
java-routing-service/
```

Make sure Maven is installed and that the service's `pom.xml` is present.

---

## Running the Application

Slotify uses three separately running applications. Start each one in its own terminal and keep all three running while using the application.

### Terminal 1 — Java routing service

From the project root:

```bash
cd java-routing-service
mvn spring-boot:run
```

The routing service runs at:

```text
http://localhost:8080
```

### Terminal 2 — Node.js backend

From the project root:

```bash
cd backend
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### Terminal 3 — React frontend

From the project root:

```bash
cd frontend
npm run dev
```

Open the Vite URL shown in the terminal. The configured development URL is:

```text
http://localhost:5173
```

### Windows example

If your project is located at `C:\Users\<your-user>\Desktop\Slotify`, the commands can be run as follows:

```powershell
# Java routing service
cd "C:\Users\<your-user>\Desktop\Slotify\java-routing-service"
mvn spring-boot:run
```

```powershell
# Backend
cd "C:\Users\<your-user>\Desktop\Slotify\backend"
npm run dev
```

```powershell
# Frontend
cd "C:\Users\<your-user>\Desktop\Slotify\frontend"
npm run dev
```

---

## How Parking Availability Works

Slotify checks availability for a specific time interval.

The dashboard sends the selected date, start time, and end time to the backend:

```http
GET /api/slots/availability?date=YYYY-MM-DD&startTime=HH:mm&endTime=HH:mm
```

The backend uses the availability service to compare the requested interval with existing bookings. A bay is returned as bookable only when it is active, has an appropriate status, and does not have a conflicting active booking for the requested interval.

This is important because a bay can be available at one time and booked at another. Its static status alone is not enough to determine whether it can be reserved for a particular time range.

The booking flow carries the selected values forward:

- `slotNumber`
- `bookingDate`
- `startTime`
- `endTime`

The backend must still validate availability when a booking is submitted. Frontend availability results should not be treated as a guarantee that the slot cannot be booked by another user in the meantime.

---

## How Route Finding Works

Slotify models the parking facility as a weighted graph:

- **Nodes** represent positions or intersections on the parking road network.
- **Edges** represent connections between nodes.
- **Edge weights** represent travel distance or cost.
- **Gates** identify starting nodes.
- **Parking bays** are associated with road nodes through their `roadNodeId`.

When the user requests a route:

1. The frontend sends the selected gate and parking bay information to the Node.js backend.
2. The backend retrieves the saved parking layout and validates the requested bay.
3. For nearest-slot routing, the backend filters the bays against the requested date and time.
4. The backend sends the graph and route request to the Java routing service.
5. The Java service applies Dijkstra's algorithm to calculate the shortest path.
6. The result is returned through the backend and displayed on the parking map.

### Java routing endpoints

The Java service exposes:

```http
POST /api/routing/nearest
POST /api/routing/path
```

### Backend routing endpoints

The frontend accesses routing through the Node.js backend:

```http
POST /api/slots/routing/nearest
POST /api/slots/routing/path
```

The nearest-slot request uses the selected gate and booking interval. The path request uses the selected gate and slot number.

---

## API Overview

The following are the main slot and routing endpoints used by the application.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/slots` | Retrieve parking slots |
| `GET` | `/api/slots/layout` | Retrieve the parking layout and mapped slots |
| `GET` | `/api/slots/availability` | Check slot availability for a time interval |
| `POST` | `/api/slots/routing/nearest` | Find the nearest suitable available slot from a gate |
| `POST` | `/api/slots/routing/path` | Find a route from a gate to a selected slot |
| `POST` | `/api/slots/import-layout` | Import the parking layout (admin access) |

The backend also contains authentication, booking, upload, and administrative slot-management routes. Their exact methods, request bodies, and access requirements should be checked in the corresponding files under `backend/routes/`.

---

## Parking Layout Data

The parking facility is stored in MongoDB as a `ParkingLayout` document with the key:

```text
main
```

The layout contains:

- Parking area metadata.
- Entry gate definitions.
- Road network nodes.
- Road network edges.
- Slot geometry and road-node associations.

The configured sample facility contains 108 parking bays across four zones, two gates, eight EV bays, four accessible bays, 33 road nodes, and 44 road edges.

Each parking slot can include information such as:

| Field | Description |
|---|---|
| `slotNumber` | Unique parking bay identifier |
| `type` | Bay type, such as Car or EV |
| `zone` | Parking zone |
| `price` | Price associated with the bay |
| `status` | Available, Occupied, or Maintenance |
| `isActive` | Whether the bay is active |
| `geometry` | Position, dimensions, and rotation on the map |
| `roadNodeId` | Road graph node associated with the bay |

The frontend uses the saved geometry to render the parking area and the road graph to display calculated routes.

---

## Troubleshooting

### Frontend cannot connect to the backend

- Confirm that the backend is running on port `5000`.
- Check the frontend API base URL.
- Check the browser console and backend terminal for errors.
- Confirm that CORS is configured for the frontend development origin.

### Routing request fails

- Confirm that the Java service is running on port `8080`.
- Confirm that `JAVA_ROUTING_URL` points to the correct service URL.
- Check that the `main` parking layout exists in MongoDB.
- Verify that the layout contains road nodes and edges.
- Verify that the selected gate has a valid `nodeId`.
- Verify that parking bays used for routing have valid `roadNodeId` values.

### Maven command is not recognized

Install Apache Maven and add its `bin` directory to your system `PATH`. Restart the terminal after updating the environment variable, then run:

```bash
mvn --version
```

### No parking bays appear as available

- Select a valid date and time range.
- Confirm that the selected interval follows the application's booking rules.
- Check whether the bays are active and have an eligible status.
- Check existing bookings for overlapping active reservations.
- Confirm that the availability API returns the expected slot data.

### Database connection fails

- Confirm that MongoDB is running, or that your Atlas cluster is reachable.
- Verify the connection string in the backend environment configuration.
- Check database network access rules and credentials.
- Restart the backend after changing environment variables.

---

## Future Enhancements

Potential improvements for future versions include:

- Live parking occupancy updates using sensors or IoT devices.
- QR-based check-in and check-out at parking entrances.
- Real-time booking and map updates.
- Payment gateway integration.
- Enhanced analytics and usage reports for administrators.
- More advanced route preferences, such as accessible routes or EV charging locations.
- Automated tests for booking conflicts, route calculation, and API authorization.

---

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test the frontend, backend, and routing service affected by your changes.
5. Submit a pull request describing the changes.

---

## Author

**Prachi Gulati**

GitHub: [@prachigulati](https://github.com/prachigulati)

---

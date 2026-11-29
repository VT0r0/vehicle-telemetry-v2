# Universal RasPi Vehicle Telemetry Gateway

**An offline-first, modular vehicle diagnostics and telemetry platform for Raspberry Pi.**

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB) ![Platform](https://img.shields.io/badge/Platform-Raspberry%20Pi-C51A4A) ![Release](https://img.shields.io/badge/Baseline-v0.2.0-blue) ![Status](https://img.shields.io/badge/Status-Development-orange)

[Features](#features) · [GUI](#application-gui) · [Architecture](#architecture) · [Quick start](#quick-start) · [Roadmap](#roadmap)

## Overview

Turn a Raspberry Pi into a vehicle edge gateway that collects standard OBD-II measurements, normalizes diagnostic responses, persists events locally and forwards them securely to a fleet platform. The software is designed to work without continuous internet access and to accommodate multiple adapter types through one diagnostic engine.

The project targets individual vehicle monitoring, fleet operations, workshop diagnostics, fuel and utilization analysis, maintenance planning and automotive research. Direct CAN bus access is a planned V2 extension, not a feature of the current release.

> Development baseline: V0.2.0 / Phase 2. This is not a production-certified automotive product. Physical adapter compatibility, power control and end-to-end MQTT integration require validation.

## Application GUI

The showcase console includes a responsive overview, vehicle diagnostics, gateway health, a CAN roadmap view, and an optional read-only local API connection. The demo runs without hardware or external JavaScript libraries.

### Vehicle dashboard cluster

![Vehicle dashboard cluster](assets/images/cluster-image-dark.png)

### Light theme

![Light theme dashboard](assets/images/dashboard-light.png)
![Light theme dashboard](assets/images/dashboard-luz.png)

### Dark theme

![Dark theme dashboard](assets/images/dashboard-dark.png)
![Dark theme dashboard](assets/images/dashboard-escuro.png)


## Features

| Feature | Release status |
|---|---|
| Bluetooth Classic SPP/RFCOMM, BLE GATT and USB ELM-compatible adapters | Drivers implemented; hardware validation pending |
| Virtual ECU simulator, PID discovery and 14 standard signals | Implemented and previously simulator-tested |
| SQLite durable outbox, migrations and JSONL export | Implemented |
| MQTT TLS and application acknowledgements | Client implemented; broker integration pending |
| Reconnection backoff, health monitoring, diagnostic history and schema validation | Integrated |
| VIN, adapter discovery, ignition and power policy | Foundations; further integration needed |
| GNSS, trips, fuel analysis, alerts and maintenance | Foundations; not full operational workflows |
| Local authenticated API and dashboard | Opt-in; showcase GUI supplied separately |
| Device provisioning and signed update verification | Foundations; no automatic OTA installation |
| Direct CAN / SocketCAN and DBC decoding | V2 planned |

## Architecture

```mermaid
flowchart TD
  V[Vehicle ECU] --> O[OBD-II adapter]
  O --> B[Bluetooth Classic / BLE / USB]
  S[Virtual ECU simulator] --> T[Transport abstraction]
  B --> T --> E[ELM diagnostic engine]
  E --> N[Normalized telemetry and validation]
  N --> D[(SQLite durable outbox)]
  D --> A[Read-only local API and GUI]
  D --> M[MQTT over TLS]
  M --> F[Future fleet backend]
  V -. V2 planned .-> C[Listen-only CAN / SocketCAN]
  C -. DBC decoding .-> N
```

<details><summary>Full target-platform infographic (concept, not release status)</summary>

![Target architecture concept](assets/images/architecture-concept.png)

The infographic depicts the intended fully developed platform, including future CAN and fleet backend features.
</details>

## Vehicle data

Depending on supported PIDs, collect engine RPM, vehicle speed, coolant and intake temperatures, engine load, throttle position, fuel level, intake pressure, mass airflow, module voltage, runtime, ambient and oil temperatures, and fuel rate. Diagnostic history and MIL handling are available with response-format limitations. VIN support is preliminary. GPS requires separate hardware; manufacturer-specific signals are not guaranteed.



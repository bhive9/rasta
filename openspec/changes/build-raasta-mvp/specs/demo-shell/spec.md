# Spec Delta

## Purpose

Provides the Raasta app shell: one Next.js mobile-first web app hosting the Driver and Customer views, switched by a demo toggle, that starts keyless under Docker and degrades gracefully when optional keys are absent.

## ADDED Requirements

### Requirement: Demo toggle switches views
The app SHALL provide a toggle that switches between the Driver view and the Customer view without reloading the page.

#### Scenario: Toggle to customer view
- **WHEN** the user activates the demo toggle
- **THEN** the Customer view renders with its own state

#### Scenario: Toggle back to driver view
- **WHEN** the user activates the toggle again while on the Customer view
- **THEN** the Driver view renders with its own state

### Requirement: Keyless start
The app SHALL start and display its main screen with no environment keys set.

#### Scenario: Start without keys
- **WHEN** the app starts with no `.env` file and no keys
- **THEN** the main screen renders and key-gated features show a "key not set" message instead of failing

### Requirement: Optional keys are documented and key-gated
The app SHALL ship a `.env.example` with placeholder values for every optional key, and SHALL NOT require a `.env` file to start.

#### Scenario: Feature needing a key without one
- **WHEN** a key-gated feature (LLM translation, Places search, Street View) is triggered without its key
- **THEN** the UI shows a "key not set" message and the app continues on its keyless path

### Requirement: One-command Docker start
The repo SHALL include a `docker-compose.yml` that starts the app on an exposed port showing the Raasta main screen, not a default server page.

#### Scenario: Docker start
- **WHEN** `docker compose up` is run from a clean checkout
- **THEN** the exposed port serves the Raasta main screen

### Requirement: Mobile-first layout
The app SHALL render its views in a mobile-first layout sized for a mounted phone screen.

#### Scenario: Viewport fit
- **WHEN** the app is opened at a phone viewport width
- **THEN** the primary actions fit the viewport without horizontal scrolling

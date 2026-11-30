# Spec Delta

## Purpose

The in-app handoff from driver to customer: a ping carrying the driver's quoted line and location pin, with optional Street View and Google Places enrichment behind key checks.

## ADDED Requirements

### Requirement: Driver ping reaches the customer view
When the driver asks for help, the Customer view SHALL receive an in-app ping containing the driver's quoted line and a location pin, without push infrastructure.

#### Scenario: Ping delivered
- **WHEN** the driver completes a successful voice request
- **THEN** the Customer view shows the ping with the quoted line and the pin

### Requirement: Location pin with live driver position
The ping SHALL include the driver's current position from the browser geolocation API.

#### Scenario: Driver shares location
- **WHEN** the driver sends the ping
- **THEN** the customer sees the driver's position on the pin

#### Scenario: GPS unavailable
- **WHEN** the driver's position cannot be determined
- **THEN** the ping notes that location is unavailable and the rest of the flow continues

### Requirement: Street View enrichment is key-gated
The ping SHALL include a Street View image at the driver's spot when a Google Maps key is set, and SHALL show a "key not set" placeholder without it.

#### Scenario: No maps key
- **WHEN** the customer opens a ping without a maps key configured
- **THEN** the image area shows a "key not set" placeholder and the flow continues

### Requirement: Places search is key-gated
When a Google Places key is set, searchable landmarks in the steps SHALL be matched near the driver's location with a distance and a Navigate button that opens Google Maps; without the key, landmark text is shown as-is.

#### Scenario: Places match found
- **WHEN** a step names "Gupta Dental" and the Places key is set
- **THEN** the top match is shown with distance and a Navigate button

#### Scenario: No Places key
- **WHEN** a step names a landmark and the Places key is not set
- **THEN** the landmark text is displayed without search results

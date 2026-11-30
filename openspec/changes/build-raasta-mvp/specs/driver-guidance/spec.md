# Spec Delta

## Purpose

The driver-facing guidance screen: full-screen high-contrast step cards readable in under a 2-second glance, tap-to-advance, a spoken step line in simple English, and the completion flow.

## ADDED Requirements

### Requirement: One step at a time
The Driver view SHALL show one route step at a time as a full-screen, high-contrast card with a large directional icon and at most 6 words of text in simple English, e.g. "RIGHT after 100m", with the next step shown greyed below.

#### Scenario: Steps displayed
- **WHEN** steps exist for the driver
- **THEN** the current step fills the screen with its icon and text, and the next step is greyed below it

### Requirement: Tap to advance
The driver SHALL advance to the next step by tapping the card.

#### Scenario: Driver taps
- **WHEN** the driver taps the current step card
- **THEN** the next step becomes current

### Requirement: Spoken step line in English
The system SHALL speak a short English line for the current step via browser speech synthesis, e.g. "Turn right after 100 meters".

#### Scenario: Step announced
- **WHEN** a new step becomes current
- **THEN** its Hindi line is spoken aloud

### Requirement: Completion flow
The Driver view SHALL show "Pahunch gaye?" with Yes and No buttons after the last step, and either party SHALL be able to end the session with a "mil gaya" tap.

#### Scenario: Arrival confirmed
- **WHEN** the driver taps Yes on the completion card
- **THEN** the session ends on both views

#### Scenario: Arrival denied
- **WHEN** the driver taps No
- **THEN** the customer view is prompted to re-describe

### Requirement: Cached steps when offline
The Driver view SHALL keep the last received steps available without network and SHALL show a "Location weak" banner when GPS or network is unavailable.

#### Scenario: Connection lost mid-route
- **WHEN** network or GPS becomes unavailable after steps were received
- **THEN** the last steps remain viewable and the "Location weak" banner is shown

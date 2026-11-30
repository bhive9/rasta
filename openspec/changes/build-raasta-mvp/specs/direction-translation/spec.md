# Spec Delta

## Purpose

Turns customer speech into ordered route steps. Tier 1 is a deterministic Hinglish parser that works with zero keys; tier 2 is an LLM translation used when a key is set. Handles counts, distances, landmarks and self-corrections.

## ADDED Requirements

### Requirement: Speech becomes ordered steps
The system SHALL translate a customer's spoken directions into an ordered list of steps, each with an action (straight, left, right, U-turn, stop), a distance or count (e.g. "1st right", "after 3 houses"), and an optional landmark.

#### Scenario: Single instruction
- **WHEN** the customer says "Yaha se 100 meter right le lo"
- **THEN** the result is one step: right, after 100 meters

#### Scenario: Multi-step instruction with landmark
- **WHEN** the customer says "Seedha aate raho, pehla right le lena, ek gol chakkar hoga beech me garden, waha se end pe aajao, Google Maps pe Gupta Dental daal do, waha se 3 ghar chhodke hai"
- **THEN** the result is ordered steps including straight, 1st right, a roundabout-with-garden landmark note, navigate-to "Gupta Dental", and stop after 3 houses

### Requirement: Deterministic keyless parser
The system SHALL include a Hinglish step parser that produces steps from transcription text without any API key, normalising variants (mere/meri, daayein/right, gol chakkar/roundabout, baad/after).

#### Scenario: Keyless translation
- **WHEN** no LLM key is set and the customer speaks directions
- **THEN** steps are produced by the deterministic parser

### Requirement: LLM translation when key is set
When an LLM key is set, the system SHALL use the LLM to translate speech into steps and SHALL fall back to the deterministic parser on LLM failure.

#### Scenario: LLM path
- **WHEN** a key is set and the customer speaks directions
- **THEN** the LLM output is used for the steps

#### Scenario: LLM failure
- **WHEN** the LLM request fails or errors
- **THEN** the deterministic parser output is used instead

### Requirement: Latest instruction wins
A new or corrected instruction from the customer SHALL replace the previous conflicting instruction, and the driver's step cards SHALL update visibly.

#### Scenario: Self-correction
- **WHEN** the customer says "nahi nahi, left" after an earlier "right" instruction
- **THEN** the affected step becomes left and the driver view reflects the change

# Spec Delta

## Purpose

Captures speech from the driver and the customer through browser speech recognition, with retry and fallback paths for unclear or low-confidence speech.

## ADDED Requirements

### Requirement: Driver asks by voice
The Driver view SHALL provide a large mic button that starts listening and transcribes the driver's spoken request, e.g. "Mere left pe IDFC bank hai".

#### Scenario: Driver speaks a request
- **WHEN** the driver taps the mic and speaks a request
- **THEN** the transcription appears on the driver screen and a ping is prepared with the extracted landmark

### Requirement: Low-confidence transcription does not guess
The system SHALL NOT act on a transcription below a confidence threshold; the Customer view shows "Samajh nahi aaya, dobara bolein" with a retry, and the Driver view shows "Customer message aa raha hai…".

#### Scenario: Unclear speech
- **WHEN** speech is transcribed with low confidence
- **THEN** no steps are generated and the retry prompt is shown

### Requirement: Customer hold-to-speak
The Customer view SHALL provide a "Hold to speak" button that records while held and transcribes on release, in casual Hinglish.

#### Scenario: Customer dictates directions
- **WHEN** the customer holds the button and speaks directions, then releases
- **THEN** the transcription is sent to the translation engine

### Requirement: Driver speech unclear fallback
When the driver's speech is unclear, the system SHALL ask the driver to repeat once; if the second attempt is also unclear, the Driver view SHALL offer typing a landmark instead.

#### Scenario: Two failed attempts
- **WHEN** the driver's speech fails transcription twice
- **THEN** a text input for the landmark is offered on the Driver view

### Requirement: Hindi-English code-switched recognition
Speech recognition SHALL be configured for Hindi-English code-switched speech so mixed utterances like "mere left pe IDFC bank hai" transcribe as one line.

#### Scenario: Mixed-language utterance
- **WHEN** the speaker mixes Hindi and English in one utterance
- **THEN** the transcription contains both languages as spoken

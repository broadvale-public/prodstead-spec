## ADDED Requirements

### Requirement: Renew a loan

The system SHALL move the due date 7 days later when the member renews and the book is not reserved.

#### Scenario: Member renews an open loan

- **GIVEN** member Ada has the book Atlas on loan and nobody has reserved it
- **WHEN** Ada renews the loan
- **THEN** the due date is 7 days later

# shelf Specification

## Purpose

The shelf lists books a member may borrow and records each loan.

## Requirements

### Requirement: Show books that are in

The shelf SHALL list a book that is not on loan.

#### Scenario: Member opens the shelf

- **GIVEN** the book Atlas is not on loan
- **WHEN** a member opens the shelf
- **THEN** the shelf lists Atlas

### Requirement: Borrow a book

The system SHALL take the book off the shelf when a member borrows it. The loan record SHALL name that member.

#### Scenario: Member borrows a book that is in

- **GIVEN** the book Atlas is not on loan
- **WHEN** member Ada borrows Atlas
- **THEN** the shelf does not list Atlas
- **AND** the loan names Ada

### Requirement: Mark a loan late

The system SHALL mark a loan late when the book is not returned soon.

#### Scenario: Book stays out

- **GIVEN** member Ada borrowed Atlas
- **WHEN** Ada has not returned Atlas
- **THEN** the loan is marked late

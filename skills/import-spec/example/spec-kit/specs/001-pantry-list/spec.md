# Feature Specification: Pantry list

**Feature Branch**: `001-pantry-list`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "A shared pantry list. A member adds an item, and the list hides an item after it is bought."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Add an item (Priority: P1)

A member adds a food item so the household can see it.

**Why this priority**: Without an item on the list, there is nothing to buy.

**Independent Test**: Add oats and read the list.

**Acceptance Scenarios**:

1. **Given** the list has no oats, **When** member Ada adds oats, **Then** the list shows oats

---

### User Story 2 - Mark an item bought (Priority: P2)

A member marks an item bought so the list no longer shows it.

**Why this priority**: A bought item should not stay on the list.

**Independent Test**: Mark oats bought and read the list.

**Acceptance Scenarios**:

1. **Given** the list shows oats, **When** member Ada marks oats bought, **Then** the list does not show oats

---

### Edge Cases

- What happens when the same item is added twice?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST show an item on the list after a member adds it
- **FR-002**: System MUST hide an item after a member marks it bought
- **FR-003**: System MUST keep only one row when a member adds the same item again soon

### Key Entities *(include if feature involves data)*

- **Item**: A food name on the shared list

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A member can add an item and see it on the list in one step

## Assumptions

- Members already share one pantry. This feature does not add accounts.

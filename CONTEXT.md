# Wedding Planner Domain Context

This context covers attendance, guest organization, and gifts for the wedding.

## Language

**Guest**:
A person recorded as attending or invited to the wedding, whether they register themselves or are added by a helper.
_Avoid_: Platform user

**Group**:
An internal label that organizes guests for coordination, such as a family, choir, or VIP list. A guest may belong to multiple groups; groups can also target messages.
_Avoid_: Side, attendance category

**Gift**:
A contribution recorded by the wedding team. The donor may be an individual or organization, and their name stands on its own whether or not they are a registered guest.
_Avoid_: Guest-only gift

**Donor type**:
Whether the gift came from an individual or an organization. An individual may be linked to a guest record or recorded by name alone.
_Avoid_: Gift recipient

**Gift recipient**:
The intended recipient: the bride, the groom, or both. This is separate from the donor and any guest record link.
_Avoid_: Donor

**Gift-to-guest link**:
An optional association between a gift and the donor's guest record. It may be made when recording the gift or later, after the donor is added as a guest.
_Avoid_: Gift recipient

## Wedding planning areas

The planner should stay organized around one wedding and keep planning records attached to that wedding. Current wedding settings, guests, groups, gifts, and team accounts are the first connected records.

### Vendors

A vendor is a supplier providing a service such as venue, catering, cake, photography, decor, music, attire, transport, rentals, beauty, or floristry. Track contact details, conversation stage, quote, next payment or follow-up date, and working notes. A vendor may later connect to budget line items, payment milestones, tasks, and the run-of-show.

### Planning tasks

A task has an owner, due date, status, priority, and optional links to a vendor, event moment, or guest logistics work. Use the same task record for checklist items across planning areas so the team does not maintain duplicate to-do lists.

### Schedule and event moments

An event moment is a timed item in the wedding day run-of-show: ceremony, portraits, reception entrance, speeches, cake cutting, first dance, and similar events. Track start and end times, location, responsible person or vendor, dependencies, and setup notes. A day-of schedule can contain multiple moments and locations.

### Budget and payments

A budget line belongs to a category and has an estimate, committed amount, paid amount, due dates, and notes. Link supplier costs to their vendor record. Keep gift contributions separate from the wedding budget until the couple or planner explicitly assigns them; gift recipient and wedding expense are different concepts.

### Cake and design brief

Cake planning needs its own details connected to the cake vendor: servings, tier count, flavors, filling, icing or finish, reference notes, delivery time and location, setup contact, and agreed price. Store design references as files when file upload is implemented; do not bury the final requirements only in a generic notes field.

### Guest logistics

Guest records remain the source for attendance and contact details. Seating, meal choices, dietary needs, accessibility needs, and transport assignments should reference a guest or group rather than duplicate names and phone numbers. Invitations and RSVP state can extend the guest record when that workflow is introduced.

## Current implementation boundary

Implemented planner records now include a vendor directory, assigned planning tasks, a time-ordered run-of-show, budget items with payment history, a dedicated cake brief for servings, tiers, flavor, icing, delivery, and setup, plus guest RSVP and logistics details with capacity-checked seating tables. Each management list uses shared loading and pagination patterns; tasks and schedule moments reference the same vendors and team members, and seating assignments reference the guest record while accounting for party size.

The next planner increment can add a first-class invitation lifecycle (save-the-date, invitation delivery, response timestamps, and follow-up history) on top of the existing RSVP states and targeted SMS campaigns. Future extensions can add separate event-day locations and multi-day schedules if the wedding needs more than one event date.

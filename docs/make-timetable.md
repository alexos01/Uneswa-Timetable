# Making a timetable from an earlier one

**Admin → Make timetable** (migration `011_make_timetable.sql`). Campus admins and super admins see it, each for their own campus. Students see nothing until a draft is published.

1. **Fill in the lecturers.** Choose *Download module list*, open the file in Excel, and type who teaches each module and when they can't, for example `Mon 08:00-12:00; Fri`. Save it as CSV and upload it. Two lecturers on one module are split with `;`. You can also add lecturers one at a time, and tap hours in their week to mark them as not available.
2. **Start a draft** from the current timetable, an earlier one, or a CSV file. Tick *It is for the other semester* to swap each module for its partner in the UNESWA Calendar. Modules without one are listed under *Modules to choose*.
3. **Sort out the clashes.** *Fix clashes for me* moves what it can, shows what it changed, and can be undone. The rest you move by hand; the app suggests times when the lecturer and a room are free.
4. **Publish.** *See what will change* counts the differences first. The timetable being replaced is kept under *Earlier timetables*.

*Who is free?* lists the lecturers free at any day and time, for all modules or one.

## What the app can't know

- **Room sizes.** It suggests only rooms the module or its subject already uses. Check that the class fits.
- **Which modules students take together.** Many modules of one course and year are options, so an overlap between them is shown but not called a clash. Automatic fixes never add one.
- **Whether a swapped module really runs next semester, or for the same courses.** The Calendar lists it, but the department decides.
- **Exams.** Publishing does not change the exam timetable.

## Rules worth knowing

- Publishing happens in one step: all of it, or none of it.
- A class that only moved keeps its students. Starting a new semester makes students choose their modules again.
- Group and staff timetables are not touched.
- Lecturers' names show on published classes. When they are away is visible only to admins.
- If two admins edit one draft at once, the second is told that their change was not saved.

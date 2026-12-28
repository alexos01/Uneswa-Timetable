# What the app takes from the UNESWA Calendar

Source: [UNESWA Calendar 2023/2024](https://www.uneswa.ac.sz/wp-content/uploads/2025/04/CALENDAR-2023-TO-2024.pdf). It is the newest edition found on the university's website on 29 December 2026, and the one the 2026/2027 prospectus links to.

| What | Where it is in the Calendar | Where it is in the app |
|---|---|---|
| Grade scale, A+ = 6.0 to F = 0.0 | Regulation 011.11 | `DEFAULT_SCALE` in `js/lib/grades.js` |
| GPA = grade points × credits ÷ credits taken | Definition 25, page 67 | `gpaEstimate` |
| Degree classes | Regulation 014.11 | `degreeClass` |
| Title, hours, credits, prerequisites | The programme tables | `js/lib/course-data.js` (made by a script) |
| Coursework and exam split | Each faculty's or department's regulations | `courseworkShare` in `js/lib/courses.js` |

## Limits

- The Calendar has no written description of what each course covers, only its title, hours, credits and prerequisites. That is what the app calls the course outline.
- 70 of the 2,471 courses have different credits in different programmes. The app shows both figures and leaves them out of the total. In the GPA they count as the average of the student's other modules, until staff or the student set the credits.
- 14 codes on the live timetable are not in the Calendar: CHE153, CSC405, CSI321, EEE211, GEP421, GEP429, GSC113, JMC223, JMC421, MAT109, MAT213, MAT217, MAT261 and PAD401.
- Projects, practicals and placements have their own marking rules, so no coursework and exam split is applied to them. The same goes for departments whose rule was not clear, including Health Sciences.
- A mark such as 84.6% counts as 80 to 84. The Calendar only lists whole marks and does not say how to round.
- The result is an estimate. Only the Registry's results are official.

## When a new Calendar is published

```sh
npm i --no-save pdfjs-dist@4
node scripts/calendar-courses.mjs CALENDAR.pdf "2026/2027" "https://www.uneswa.ac.sz/…/CALENDAR.pdf"
```

Check a few courses against the PDF, check the grade scale and the coursework splits by hand, run `npm test`, and raise the cache version in `sw.js`.

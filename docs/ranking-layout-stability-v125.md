# Ranking progress layout stability

The metadata block reserves three 18px lines on first paint. Batch progress reuses a single fixed-height, single-line node and uses tabular numerals. Long pending/completed wording is shortened; detailed pending wording remains in the title. Progress ticks update only text, never replace the table. Existing complete-pass scoring and idle-only publication remain unchanged.

Single-row tables use explicit column tracks and a fixed table width. Two-row grids use stable 60px row tracks. This keeps numeric width, percentage changes and loading text from reallocating columns or resizing rows. Tables without headers (selected stock outside the first page) derive track count from their cells.

Regression checks cover progress digit boundaries (0, 64, 960, 1024, 1981), unchanged table/progress node identities, reserved heights, and column track counts at 390, 820 and 1440 viewport widths; existing sorting, selection and industry behaviour tests remain in place.

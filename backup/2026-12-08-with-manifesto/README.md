# Backup, 8 December 2026

The site as it was before the homepage was reduced to the Figma frame 40:363 and the motion was toned down.

- `index.html` still contains the manifesto section ("Waar we voor staan"), between the vacancies and the values.
- `styles.css` and `main.js` contain its styling and scroll-linked word highlight (`.manifesto`, `data-scrub`, `data-grow`),
  plus the original, stronger entrance animations and card hovers.
- `manifesto.webp` is the section background; it belongs in `assets/`.
- The manifesto translations are still in the live `i18n.js`.

To restore: copy the files back to the project root and move `manifesto.webp` to `assets/`.
These pages are not linked from the site; paths inside them assume the project root.

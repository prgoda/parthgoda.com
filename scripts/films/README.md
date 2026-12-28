# Article films

Partnership articles are told in short, silent, looping films with very little text. `renesas-atom/film.html` is the reference: copy its structure, not its story.

## The look

A luxury product film: a quiet studio, porcelain, black lacquer and brushed gold, slow camera moves.

- Restrained. No cartoon faces, bouncing, bright colours, gradients, glows, logos or mascots.
- Gold means "the subject of this article". Everyone else is steel or grey.
- One idea per film, readable with no sound in one viewing.
- Text is the site's headline font, in empty space, never over an object. Two or three short lines at most.
- No em or en dashes in any visible text, in films or posts. Write "2031 to 2033" and use commas. American spelling.
- Labels are at least 25px at the 800x600 stage size, so they survive on a phone.
- Company names are plain text. Never draw a logo, and never make a company look villainous or foolish unless a cited source supports it.
- Every claim on screen must be in the article and sourced there. Say "the idea" or "plans to" for anything not yet agreed.

## The usual three films

1. The deal (light, 9 to 10s): what each side brings, then what they plan to do together.
2. Why it is different (dark, 8s, seamless loop): the usual route in grey, this deal in gold.
3. Why now (light, 8 to 9s): the one number or change that explains the timing.

Use two films if a third would be padding. Build props that fit the story (a ship, a battery, a phone, a server rack) from simple shapes with `mesh`, `lathe` and `RB`, using `mats`. Do not put a robot in a story that is not about robots.

## Setup

    npm i --no-save three@0.170.0 @fontsource-variable/playfair-display @fontsource-variable/inter
    pip install imageio-ffmpeg
    export FFMPEG=$(python3 -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())")

Playwright and Chromium must already be available. Do not add these packages to package.json.

## Making a film

1. Create `scripts/films/<slug>/film.html` from the reference. `run({ 1: { D, poster, setup }, ... })` defines the scenes. `setup()` builds the scene once and returns `draw(t)`, which must depend only on `t`.
2. Preview often. Look at the images and fix overlaps, cropping and text over objects before rendering:

       node scripts/films/render.mjs still <slug> <scene> /tmp/stills 1 4 7

3. Render the scenes one after another, in the background. Each takes about 6 to 10 minutes and uses all 4 cores:

       node scripts/films/render.mjs film <slug> <scene> public/films/<slug>/1-deal

4. Look at frames from the finished videos, including the first and last.
5. Use them in the post. `label` describes the film for screen readers. `caption` is optional.

       <Film src="/films/<slug>/1-deal" label="What happens in the film." caption="Still undecided: price and timing." />

Aim for under 3 MB per film.

## Kit (`studio.js`)

`studio({ dark })` returns: `chip(size, trim, parent)`, `robot(parent)` with `pose`, `glow` and `gild`, `plinth`, `table`, `wafer`, `thread` (a line that returns its curve), `bead`, `travel(object, curve, p)`, `mesh`, `lathe`, `mats`, `mat`, `captions`, `label`, `text`, `aim` (centre of the light and shadows, keep it near the subject) and `shoot(position, target, aperture, fade)`.

Call `shoot` once per frame, then the functions returned by `captions` and `label`. A film that fades should reach fade 1 at both ends. A film that loops without a fade must have every motion repeat a whole number of times in `D`.

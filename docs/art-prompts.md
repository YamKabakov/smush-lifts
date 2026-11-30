# Art prompts (Gemini)

Every illustration in the app is Duchess, drawn as one consistent cartoon
character. Generate the **reference pose first**. Then attach that image to
every later prompt so Gemini keeps the same dog.

## How to run them

1. Attach 2–3 real photos of Duchess as reference: a clear face shot (lying
   on the carpet) and a full-body standing shot work best.
2. Paste the **style block** below, then the prompt for the asset.
3. Once you have a reference pose you like, attach *that image* (plus one
   photo) to every other prompt, and add: "Same character as the attached
   illustration."
4. Send me the PNGs. I'll cut the backgrounds, size them and wire them in.

## Style block (paste before every prompt)

> Flat 2D vector cartoon in a cute sticker style. Soft, rounded shapes, clean
> even outlines in dark plum (#2B1A22), minimal shading (one soft shadow tone
> at most), no gradients, no texture, no text, no watermark, no border.
>
> The character is Duchess, a Staffordshire bull terrier mix. Stocky,
> muscular little body. Short glossy coat that is dark chocolate-black
> (#3A2A2E with warm brown highlights). Broad head, short muzzle, black nose.
> Half-folded "rose" ears that flop back. Big round dark-brown eyes with a
> sweet, slightly worried brow. A white blaze on her chest, a small white
> spot under her chin, and white tips on her toes. Thin tail.
>
> Palette: hot pink #E0115F, bright pink #FF4F9A, blush #FFD1E3, red #E11D48,
> white. Keep it bright, friendly and simple enough to read at small sizes.

## Assets

### 1. Reference pose: default (`mascot-default.png`)

> Duchess sitting upright facing the viewer, head tilted slightly, happy
> soft smile, wearing a pink bucket hat (#FF4F9A with a blush #FFD1E3 band).
> Full body, centered, on a plain pure white background. Square, 1024×1024.

### 2. App icon (`icon-source.png`)

> App icon. Close-up of Duchess's head and shoulders, facing forward, big eyes,
> sweet expression, wearing the pink bucket hat. A hot pink (#E0115F)
> background filling the entire square edge to edge, with a subtle lighter
> pink (#FF4F9A) glow behind her head. Keep her within the central 70% of the
> canvas. No rounded corners, no border, no text. Square, 1024×1024.

iOS rounds the corners itself, so the image must be a full square.

### 3. PR celebration (`mascot-pr.png`)

> Duchess standing proudly with her chest puffed out, chin up, eyes closed
> happily, wearing a small gold crown tilted on her head. Full body,
> centered, plain pure white background. Square, 1024×1024.

### 4. Workout finished / weekly goal hit (`mascot-party.png`)

> Duchess bouncing mid-jump with her front paws up, mouth open with tongue
> out in an excited grin, wearing a striped pink-and-red party hat. Full
> body, centered, plain pure white background. Square, 1024×1024.

### 5. Empty states (`mascot-sleepy.png`)

> Duchess lying down with her chin resting on her crossed front paws (white
> toe tips visible), eyes closed, sleepy and content. The pink bucket hat has
> slipped over one ear. A tiny "z" shape drawn as a simple pink curl above
> her, not as a letter. Full body, centered, plain pure white background.
> Wide, 1536×1024.

### 6. Streak milestone (`mascot-streak.png`)

> Duchess sitting and holding a tiny pink dumbbell in her mouth, tail
> wagging, proud eyes, wearing the pink bucket hat. Full body, centered,
> plain pure white background. Square, 1024×1024.

## What to check before sending

- She looks like the same dog in every image: coat colour, white chest
  and toes, ear shape.
- No text or letters anywhere. Gemini likes to add "Zzz" or a logo.
- The background is plain white (assets 1, 3–6) or full-bleed pink (2).

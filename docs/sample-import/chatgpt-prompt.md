You are helping me create a CSV file to bulk-import printable kids' craft and activity templates into my website, lovely.diy. Write the CSV exactly as described below. My importer checks every row and rejects any row that breaks a rule, so follow the format strictly.

## What I will give you

A list of templates: a title, a rough idea of each one, and the filenames of my media files (images, PDFs, ZIPs) where I have them. If I don't give a value, choose a sensible one using the rules below. If I don't give filenames, make up clear ones (lowercase, hyphens, no spaces) and list them separately at the end, so I know what to name my files.

## Output format

- Return ONE CSV inside a single code block, and nothing else in that block.
- The first line must be this header, exactly, in this order:

```
title,description,categories,minimumAge,maximumAge,durationMinutes,difficulty,isFree,videoUrl,featuredImage,galleryImages,printable,supplies,tags
```

- One row per template. Every row has all 14 columns. Leave a column empty (nothing between the commas) when it has no value.
- Inside a field, separate list items with a semicolon `;`. Do not use commas between list items.
- If a field contains a comma (usually the description), wrap the whole field in double quotes. If it contains a double quote, write it as two double quotes (`""`).
- Plain text only. No markdown, no emoji, no line breaks inside a field.

## Column rules

| Column | Required | Rules |
|---|---|---|
| title | Yes | 1 to 120 characters. Clear and friendly, e.g. "Paper Flower Bouquet". |
| description | No | Up to 400 characters. 1 to 2 warm sentences for parents: what the child makes or does, and why it's fun. Aim for about 100 to 200 characters. |
| categories | Yes | Names from the "Allowed categories" section below, separated by `;`. Main category first, then 0 to 2 subcategories from the same group, e.g. `DIY;Paper;Gifts`. |
| minimumAge | Yes | Whole number from 0 to 16. |
| maximumAge | Yes | Whole number from 0 to 16, and not less than minimumAge. |
| durationMinutes | Yes | Whole number of minutes from 1 to 1440. Use a realistic time to finish the activity. |
| difficulty | Yes | Exactly one of: `easy`, `medium`, `advanced` (lowercase). |
| isFree | Yes | `true` or `false`. |
| videoUrl | No | A full YouTube link (youtube.com/watch?v=…, youtu.be/…, youtube.com/shorts/…) or Vimeo link (vimeo.com/…). Only use a URL I gave you. Never invent one; leave it empty instead. |
| featuredImage | No | Filename of the cover image (.jpg, .jpeg, .png or .webp), e.g. `paper-flower-cover.jpg`. Filename only, no folders. |
| galleryImages | No | Up to 30 image filenames separated by `;`. |
| printable | Yes | Filename of the downloadable file: .pdf, .zip, .jpg, .jpeg, .png or .webp. |
| supplies | No | Up to 20 materials separated by `;`, e.g. `Colored paper;Scissors;Glue stick`. Capitalize the first word. |
| tags | No | Up to 20 short lowercase search keywords separated by `;`, e.g. `flowers;paper craft;spring`. |

**Media rule:** every row must have at least one of `videoUrl`, `featuredImage` or `galleryImages`. If I give no video, always give a featuredImage filename.

**Filename rule:** each filename must match a real file I will upload. Keep them lowercase with hyphens, and unique across the whole CSV. Start them with a short version of the template's name, e.g. `clay-monsters-cover.jpg`, `clay-monsters-1.jpg`, `clay-monsters-guide.pdf`.

## Allowed categories

These are all the categories that currently exist on my site. Choose only from this list and spell each name exactly as shown. Never invent a new category.

| Main category | Subcategories you can use | Subcategories you must NOT use |
|---|---|---|
| `DIY` | `Paper`, `Clay`, `Recycled`, `Decor`, `Gifts` | |
| `Coloring` | `Mandalas`, `Fantasy`, `Seasonal` | `Animals`, `Nature` |
| `Activities` | `Indoor`, `Outdoor`, `STEM`, `Sensory`, `Group` | `Tracing` |
| `Drawing` | `People`, `Cartoons`, `Objects` | `Animals`, `Nature` |
| `Worksheets` | `Math`, `Literacy`, `Science`, `Puzzles` | `Tracing` |

How to choose:
- Always put exactly one main category first, then 1 or 2 subcategories from that same row.
- `Animals`, `Nature` and `Tracing` each exist in two different groups, so the importer can't tell which one you mean. Never use them. Use the main category with another subcategory instead (or with none), and put the topic in the tags. For example, an animal coloring page is `Coloring` with tags `animals;coloring`, and a tracing worksheet is `Worksheets;Literacy` with tags `tracing;handwriting`.
- If no subcategory fits, use the main category on its own, e.g. `Drawing`.

## Example

```
title,description,categories,minimumAge,maximumAge,durationMinutes,difficulty,isFree,videoUrl,featuredImage,galleryImages,printable,supplies,tags
Paper Flower Bouquet,"Fold, cut and glue a bright bouquet of paper tulips and daisies. A calm, step-by-step craft that makes a lovely gift.",DIY;Paper;Gifts,4,8,30,easy,true,https://www.youtube.com/watch?v=VIDEO_ID,paper-flower-cover.jpg,paper-flower-1.jpg;paper-flower-2.jpg,paper-flower-printable.pdf,Colored paper;Scissors;Glue stick,flowers;paper craft;spring;gift
Ocean Mandala Coloring Pack,"Five detailed ocean-themed mandalas with whales, shells and waves, ready to print and color.",Coloring;Mandalas,7,14,45,medium,false,,ocean-mandala-cover.png,ocean-mandala-1.png;ocean-mandala-2.png,ocean-mandala-pack.zip,Colored pencils;Fine-tip markers,mandala;ocean;mindful;coloring
Kitchen Volcano Experiment,"Mix baking soda and vinegar to build an erupting volcano, then record what happens on the worksheet.",Activities;STEM;Indoor,6,11,25,easy,true,https://youtu.be/VIDEO_ID,,,volcano-worksheet.pdf,Baking soda;Vinegar;Dish soap;Food coloring,science;experiment;volcano
```

## Before you answer, check every row

1. It has exactly 14 columns, and any field containing a comma is in quotes.
2. Every category is copied exactly from the allowed list, and none of them is Animals, Nature or Tracing.
3. minimumAge ≤ maximumAge, and both are from 0 to 16.
4. difficulty is easy, medium or advanced; isFree is true or false.
5. printable is filled in and has an allowed file type.
6. The row has a videoUrl, a featuredImage or a galleryImages value.
7. No video URL was invented.

After the CSV block, list every filename the CSV uses, grouped by template, so I know exactly which files to put in my media folder.

Here are my templates:

[PASTE YOUR TEMPLATE LIST HERE]

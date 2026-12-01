-- Heading and subtext shown on each category page, editable in Manage categories.
-- Additive and safe to re-run: text an admin has already saved is never overwritten.
alter table public.template_categories
  add column if not exists heading text check (char_length(heading) between 1 and 80),
  add column if not exists subtext text check (char_length(subtext) between 160 and 170);

update public.template_categories as categories
set heading = coalesce(categories.heading, copy.heading),
    subtext = coalesce(categories.subtext, copy.subtext)
from (values
  ('diy', 'DIY Crafts for Kids', 'Cut, fold, shape and build with printable DIY crafts for kids. Pick a project, gather a few simple supplies and make something together that they will love to keep.'),
  ('coloring', 'Coloring Pages for Kids', 'Print a page, grab the crayons and let them color their way. Find animals, nature, mandalas, fantasy scenes and seasonal pages for quiet time and creative afternoons.'),
  ('activities', 'Fun Activities for Kids', 'Keep little hands and curious minds busy with printable activities for home or class. Explore indoor fun, outdoor play, STEM, sensory ideas, tracing and group games.'),
  ('drawing', 'Drawing Ideas for Kids', 'Help kids draw with confidence, one simple line at a time. Choose animals, people, nature, cartoons or everyday objects, then print a page and start sketching together.'),
  ('worksheets', 'Printable Worksheets for Kids', 'Make practice feel more like play with printable worksheets for kids. Explore math, literacy, science, tracing and puzzles to use at home, in class or on the weekend.'),
  ('birthday', 'Birthday Crafts and Printables', 'Make their birthday feel extra special with crafts and printables to create together. Find handmade ideas for decorating, celebrating and keeping little guests happy.'),
  ('classroom', 'Classroom Crafts and Printables', 'Bring more creativity to your classroom with crafts and printables made for learning together. Find hands-on ideas for lessons, group work, displays and quiet moments.'),
  ('parents', 'Printables and Ideas for Parents', 'Make family days a little easier and a lot more creative. Find printables and simple ideas made with parents in mind, ready to use whenever you have a moment together.'),
  ('cards', 'Handmade Cards for Kids to Make', 'Turn a kind thought into a card made by hand. Print, color, cut and fold cards with your child, then add a name, a message and plenty of love before you give it away.'),
  ('diy-paper', 'Paper Crafts for Kids', 'Turn a few sheets of paper into something wonderful. Print a paper craft, then cut, fold and glue it together with your child for an easy project at home or in class.'),
  ('diy-clay', 'Clay Crafts for Kids', 'Roll, pinch and press clay into something they will be proud to show. Find playful clay projects for little hands, with clear ideas for creating together step by step.'),
  ('diy-recycled', 'Recycled Crafts for Kids', 'Give boxes, tubes and bottles a second life. Find recycled crafts that help kids look at everyday things in a new way and turn them into something fun to play with.'),
  ('diy-decor', 'DIY Decor Crafts for Kids', 'Brighten a bedroom, shelf or party table with decorations made by little hands. Find DIY decor crafts to cut, color and put together, then display with pride at home.'),
  ('diy-gifts', 'Handmade Gifts Kids Can Make', 'The sweetest gifts are the ones they make themselves. Find handmade gift ideas for family, friends and teachers that kids can create, decorate and give with a smile.'),
  ('coloring-animals', 'Animal Coloring Pages', 'Bring favorite animals to life with a handful of colors. Print animal coloring pages for kids who love pets, farms, jungles and oceans, and enjoy some calm creativity.'),
  ('coloring-nature', 'Nature Coloring Pages', 'Color the great outdoors from the kitchen table. Print nature coloring pages filled with the beauty of plants, flowers and landscapes for a calm and creative break.'),
  ('coloring-mandalas', 'Mandala Coloring Pages', 'Slow down and color one small shape at a time. Print mandala coloring pages with patterns kids can fill in their own way, ideal for quiet time and a calm end to the day.'),
  ('coloring-fantasy', 'Fantasy Coloring Pages', 'Step into a world of magic with fantasy coloring pages for kids. Print a favorite, choose the brightest colors and let them imagine the story behind every little scene.'),
  ('coloring-seasonal', 'Seasonal Coloring Pages', 'Celebrate the year one page at a time. Print seasonal coloring pages for holidays, changing weather and special days, then hang the finished artwork where all can see.'),
  ('tracing', 'Tracing Activities for Kids', 'Build steady hands through simple, playful tracing. Print activities that invite kids to follow lines and shapes, practice pencil control and enjoy every small success.'),
  ('activities-indoor', 'Indoor Activities for Kids', 'Rainy day, slow morning or too hot to go out? Print an indoor activity and keep kids happily busy with hands-on fun that needs only a little space and a few supplies.'),
  ('activities-outdoor', 'Outdoor Activities for Kids', 'Take the fun outside with printable activities for the garden, park or playground. Find simple ideas that get kids moving, noticing and exploring the world around them.'),
  ('activities-stem', 'STEM Activities for Kids', 'Let them test, build and ask why. Find hands-on STEM activities that introduce science, technology, engineering and math through simple projects kids can try with you.'),
  ('activities-sensory', 'Sensory Activities for Kids', 'Explore colors, textures and movement through play. Find sensory activities that give kids something to touch, notice and talk about, with simple ideas to try at home.'),
  ('activities-group', 'Group Activities for Kids', 'Bring siblings, friends or the whole class together. Find group activities that help kids take turns, share ideas and have fun as a team at home, school or a party.'),
  ('drawing-animals', 'Animal Drawing Ideas for Kids', 'Help kids draw the animals they love, from furry pets to wild creatures. Print a drawing page, start with simple shapes and add the details that make it all their own.'),
  ('drawing-people', 'People Drawing Ideas for Kids', 'Draw faces, families and friends with simple ideas for kids. Print a page, start with easy shapes and let them add the hair, clothes and smiles that tell their own story.'),
  ('drawing-nature', 'Nature Drawing Ideas for Kids', 'Draw flowers, trees, skies and more with nature ideas for kids. Print a page to start, look closely at the world outside and sketch its shapes together, line by line.'),
  ('drawing-cartoons', 'Cartoon Drawing Ideas for Kids', 'Big eyes, silly smiles and plenty of personality. Find cartoon drawing ideas that help kids create fun characters from simple shapes, then make up stories about them.'),
  ('drawing-objects', 'Object Drawing Ideas for Kids', 'Turn everyday things into drawing practice. Find simple object drawing ideas that help kids notice shapes, lines and details, then sketch what they see with confidence.'),
  ('worksheets-math', 'Math Worksheets for Kids', 'Help numbers make sense with printable math worksheets for kids. Practice a little at a time with pages you can use at home or in class, at a pace that suits your child.'),
  ('worksheets-literacy', 'Literacy Worksheets for Kids', 'Support early reading and writing with printable literacy worksheets. Explore letters, sounds and words together through simple pages to use at home or in the classroom.'),
  ('worksheets-science', 'Science Worksheets for Kids', 'Feed their curiosity with printable science worksheets for kids. Find simple pages that help them observe, ask questions and learn how things work at home or in class.'),
  ('worksheets-tracing', 'Tracing Worksheets for Kids', 'Get ready for writing with printable tracing worksheets. Kids can follow lines, shapes and letters to practice pencil control, one page at a time and at their own pace.'),
  ('worksheets-puzzles', 'Puzzle Worksheets for Kids', 'Give growing minds something fun to figure out. Print puzzle worksheets that help kids look closely, think things through and enjoy that happy moment of solving it.')
) as copy (slug, heading, subtext)
where categories.slug = copy.slug;

-- Lets the API see the new columns straight away.
notify pgrst, 'reload schema';

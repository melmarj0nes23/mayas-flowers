-- Maya's Flower Shop — Initial Branch, Settings, and Catalog Seed
-- Safe to re-run (uses INSERT OR IGNORE).

INSERT OR IGNORE INTO app_settings (key, value) VALUES
  ('shop_name', 'Maya''s Flower Shop'),
  ('shop_tagline', 'Make Every Moment Bloom.');

INSERT OR IGNORE INTO branches (
  id, name, city_province, address, hours, phone, email, facebook_url, pickup_note, default_delivery_fee_centavos, is_active
) VALUES
  (
    'calaca',
    'Calaca, Batangas',
    'Calaca, Batangas',
    'San Rafael St., Poblacion 3, Calaca, Batangas City, Philippines, 4212',
    'Monday – Sunday, 8:00 AM – 7:00 PM',
    '0952 407 2418',
    'flowershopmaya@gmail.com',
    'https://www.facebook.com/profile.php?id=61596202048450',
    'Same-day studio pickup and local Batangas courier preparation.',
    15000,
    1
  ),
  (
    'lemery',
    'Lemery, Batangas',
    'Lemery, Batangas',
    '66 General Luna St, Lemery, 4209 Batangas',
    'Monday – Sunday, 8:00 AM – 7:00 PM',
    '0917 821 3659',
    'flowershopmaya@gmail.com',
    'https://www.facebook.com/profile.php?id=61570833030065',
    'Same-day studio pickup and coastal Batangas delivery dispatch.',
    15000,
    1
  );

INSERT OR IGNORE INTO products (
  id, slug, name, short_description, full_description, price_centavos,
  image_url, image_alt, occasions_json, available_branches_json,
  stems_note, wrapping_note, dimensions_note, is_best_seller, is_active
) VALUES
  (
    'maya-classic',
    'the-maya-classic',
    'The Maya Classic',
    'Blush and ivory garden roses wrapped in cotton paper with silk ribbon.',
    'Our signature atelier hand-tied bouquet pairing velvety blush roses with fragrant ivory garden roses and silver-dollar eucalyptus, finished in archival cream cotton paper and an espresso silk ribbon.',
    285000,
    '/src/assets/images/product_maya_classic_1796464755430.jpg',
    'The Maya Classic bouquet of blush pink and ivory roses tied with an espresso ribbon',
    '["birthday","anniversary","just-because"]',
    '["calaca","lemery"]',
    'Blush roses, ivory garden roses, astilbe, and eucalyptus.',
    'Warm cream cotton paper with hand-frayed espresso silk ribbon.',
    'Approx. 38 cm height · 32 cm diameter',
    1,
    1
  ),
  (
    'pure-elegance',
    'pure-elegance',
    'Pure Elegance',
    'Cascading white phalaenopsis orchids and ivory roses in matte ceramic.',
    'An architectural study in white and soft olive. Cascading phalaenopsis orchid stems meet luminous ivory garden roses and delicate sweet pea inside a keepsake matte stone vessel.',
    365000,
    '/src/assets/images/product_pure_elegance_1796464757027.jpg',
    'Pure Elegance white orchids and ivory garden roses in a matte beige ceramic vase',
    '["sympathy","anniversary"]',
    '["calaca","lemery"]',
    'White phalaenopsis orchids, ivory garden roses, sweet pea, olive branches.',
    'Presented in a reusable warm beige matte ceramic vessel.',
    'Approx. 44 cm height · 40 cm span',
    1,
    1
  ),
  (
    'blush-romance',
    'blush-romance',
    'Blush Romance',
    'Dusty blush peonies, cream dahlias, and spray roses in woven linen.',
    'Generously layered for milestone celebrations and quiet declarations alike. Lush blush peonies and sculptural cream dahlias are softened by silvery sage foliage and muted blush silk.',
    340000,
    '/src/assets/images/product_blush_romance_1796464756152.jpg',
    'Blush Romance bouquet with blush peonies, cream dahlias, and spray roses',
    '["anniversary","birthday"]',
    '["calaca","lemery"]',
    'Blush peonies, cream dahlias, pink spray roses, lamb''s ear, eucalyptus.',
    'Textured beige linen wrap finished with muted blush silk ribbon.',
    'Approx. 40 cm height · 36 cm diameter',
    1,
    1
  ),
  (
    'garden-dreams',
    'garden-dreams',
    'Garden Dreams',
    'Airy cream ranunculus, champagne lisianthus, and chamomile in fluted glass.',
    'Inspired by early morning harvests, this meadow-toned arrangement pairs ruffled cream ranunculus and apricot-blush garden roses with wild chamomile sprigs in a fluted glass vase.',
    295000,
    '/src/assets/images/product_garden_dreams_1796464757406.jpg',
    'Garden Dreams arrangement of cream ranunculus and peach roses in fluted glass vase',
    '["birthday","just-because"]',
    '["calaca","lemery"]',
    'Cream ranunculus, peach garden roses, lisianthus, chamomile, trailing greens.',
    'Arranged in a clear fluted glass vase ready for display.',
    'Approx. 36 cm height · 30 cm diameter',
    1,
    1
  );

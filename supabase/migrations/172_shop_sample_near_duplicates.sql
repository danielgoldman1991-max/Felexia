-- 172: skip near-duplicate sample products. Additive. Apply manually. Do not wrap in begin/commit.
-- Does not edit migrations 170 or 171. Replaces shop_apply_preset with the same arguments.
-- A sample is skipped when an active product already has the same folded name:
-- accents, œ/æ, extra spaces, a missing space before kg/g/l/ml/cl, and a trailing plural s.
-- "Riz 1kg" matches "Riz 1 kg". "Œuf" matches "Œufs". Existing rows are never updated.

create or replace function app_private.shop_fold_product_name(p_name text)
returns text
language sql
immutable
as $fold$
  select regexp_replace(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          translate(
            replace(replace(lower(btrim(coalesce(p_name, ''))), 'œ', 'oe'), 'æ', 'ae'),
            'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ',
            'aaaaaaceeeeiiiinooooouuuuyy'
          ),
          '(\d)\s*[,.]\s*(\d)',
          '\1.\2',
          'g'
        ),
        '(\d)\s*(ml|cl|kg|g|l)\M',
        '\1 \2',
        'g'
      ),
      '\s+',
      ' ',
      'g'
    ),
    's$',
    ''
  );
$fold$;

revoke all on function app_private.shop_fold_product_name(text) from public, anon, authenticated;

create or replace function public.shop_apply_preset(p_org uuid, p_preset text, p_with_samples boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, app_private
as $fn$
declare
  v_catalog jsonb := $preset${"grocery":{"width":58,"payments":["cash","card","credit"],"modules":["credit","weight","packs","barcode"],"tips":false,"unit":"pièce","vat":"VAT_0","categories":[{"name":"Épicerie","icon":"🛒","vat":"VAT_0","unit":"pièce"},{"name":"Frais","icon":"🥬","vat":"VAT_0","unit":"kg"},{"name":"Boissons","icon":"🥤","vat":"VAT_20","unit":"pièce"},{"name":"Hygiène","icon":"🧼","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Huile 1 L","category":"Épicerie","price":18,"vat":"VAT_0","unit":"L","image":"/shop/starters/grocery/huile-1-l.svg","weight":false,"variant":null},{"name":"Sucre 1 kg","category":"Épicerie","price":10,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/grocery/sucre-1-kg.svg","weight":false,"variant":null},{"name":"Farine 1 kg","category":"Épicerie","price":8,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/grocery/farine-1-kg.svg","weight":false,"variant":null},{"name":"Riz 1 kg","category":"Épicerie","price":12,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/grocery/riz-1-kg.svg","weight":false,"variant":null},{"name":"Thé","category":"Épicerie","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/grocery/the.svg","weight":false,"variant":null},{"name":"Café","category":"Épicerie","price":40,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/grocery/cafe.svg","weight":false,"variant":null},{"name":"Œufs","category":"Frais","price":1.5,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/grocery/oeufs.svg","weight":false,"variant":null},{"name":"Tomates","category":"Frais","price":6,"vat":"VAT_0","unit":"kg","image":"/shop/starters/grocery/tomates.svg","weight":true,"variant":null},{"name":"Olives","category":"Frais","price":40,"vat":"VAT_20","unit":"kg","image":"/shop/starters/grocery/olives.svg","weight":true,"variant":null},{"name":"Eau 1,5 L","category":"Boissons","price":5,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/grocery/eau-1-5-l.svg","weight":false,"variant":null},{"name":"Savon","category":"Hygiène","price":6,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/grocery/savon.svg","weight":false,"variant":null}]},"superette":{"width":80,"payments":["cash","card","credit"],"modules":["credit","weight","packs","barcode"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Épicerie","icon":"🛒","vat":"VAT_0","unit":"pièce"},{"name":"Frais","icon":"🥛","vat":"VAT_0","unit":"pièce"},{"name":"Boissons","icon":"🥤","vat":"VAT_20","unit":"pièce"},{"name":"Snacking","icon":"🍪","vat":"VAT_20","unit":"pièce"},{"name":"Hygiène","icon":"🧴","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Pain","category":"Épicerie","price":2,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/superette/pain.svg","weight":false,"variant":null},{"name":"Lait 1 L","category":"Frais","price":8,"vat":"VAT_0","unit":"L","image":"/shop/starters/superette/lait-1-l.svg","weight":false,"variant":null},{"name":"Yaourt","category":"Frais","price":3,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/superette/yaourt.svg","weight":false,"variant":null},{"name":"Fromage","category":"Frais","price":18,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/superette/fromage.svg","weight":false,"variant":null},{"name":"Œufs","category":"Frais","price":1.5,"vat":"VAT_0","unit":"pièce","image":"/shop/starters/superette/oeufs.svg","weight":false,"variant":null},{"name":"Eau 1,5 L","category":"Boissons","price":5,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/eau-1-5-l.svg","weight":false,"variant":null},{"name":"Soda","category":"Boissons","price":8,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/soda.svg","weight":false,"variant":null},{"name":"Jus","category":"Boissons","price":12,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/jus.svg","weight":false,"variant":null},{"name":"Biscuits","category":"Snacking","price":7,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/biscuits.svg","weight":false,"variant":null},{"name":"Chips","category":"Snacking","price":6,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/chips.svg","weight":false,"variant":null},{"name":"Lessive","category":"Hygiène","price":25,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/superette/lessive.svg","weight":false,"variant":null},{"name":"Huile 1 L","category":"Épicerie","price":18,"vat":"VAT_0","unit":"L","image":"/shop/starters/superette/huile-1-l.svg","weight":false,"variant":null}]},"cafe":{"width":80,"payments":["cash","card"],"modules":["tables","kitchen","tips"],"tips":true,"unit":"pièce","vat":"VAT_10","categories":[{"name":"Boissons chaudes","icon":"☕","vat":"VAT_10","unit":"pièce"},{"name":"Boissons froides","icon":"🧊","vat":"VAT_20","unit":"pièce"},{"name":"Viennoiseries","icon":"🥐","vat":"VAT_10","unit":"pièce"}],"tables":[{"zone":"salle","name":"salle 1"},{"zone":"salle","name":"salle 2"},{"zone":"salle","name":"salle 3"},{"zone":"salle","name":"salle 4"},{"zone":"terrasse","name":"terrasse 1"},{"zone":"terrasse","name":"terrasse 2"},{"zone":"terrasse","name":"terrasse 3"},{"zone":"terrasse","name":"terrasse 4"},{"zone":"lounge","name":"lounge 1"},{"zone":"lounge","name":"lounge 2"},{"zone":"lounge","name":"lounge 3"},{"zone":"lounge","name":"lounge 4"}],"samples":[{"name":"Café express","category":"Boissons chaudes","price":10,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/cafe-express.svg","weight":false,"variant":null},{"name":"Café allongé","category":"Boissons chaudes","price":10,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/cafe-allonge.svg","weight":false,"variant":null},{"name":"Thé","category":"Boissons chaudes","price":8,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/the.svg","weight":false,"variant":null},{"name":"Cappuccino","category":"Boissons chaudes","price":14,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/cappuccino.svg","weight":false,"variant":null},{"name":"Eau minérale","category":"Boissons froides","price":5,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cafe/eau-minerale.svg","weight":false,"variant":null},{"name":"Jus d'orange","category":"Boissons froides","price":12,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cafe/jus-d-orange.svg","weight":false,"variant":null},{"name":"Croissant","category":"Viennoiseries","price":6,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/croissant.svg","weight":false,"variant":null},{"name":"Pain au chocolat","category":"Viennoiseries","price":7,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/cafe/pain-au-chocolat.svg","weight":false,"variant":null}]},"restaurant":{"width":80,"payments":["cash","card"],"modules":["tables","kitchen","tips"],"tips":true,"unit":"pièce","vat":"VAT_10","categories":[{"name":"Entrées","icon":"🥗","vat":"VAT_10","unit":"pièce"},{"name":"Plats","icon":"🍽️","vat":"VAT_10","unit":"pièce"},{"name":"Desserts","icon":"🍮","vat":"VAT_10","unit":"pièce"},{"name":"Boissons","icon":"🥤","vat":"VAT_20","unit":"pièce"}],"tables":[{"zone":"salle","name":"salle 1"},{"zone":"salle","name":"salle 2"},{"zone":"salle","name":"salle 3"},{"zone":"salle","name":"salle 4"},{"zone":"terrasse","name":"terrasse 1"},{"zone":"terrasse","name":"terrasse 2"},{"zone":"terrasse","name":"terrasse 3"},{"zone":"terrasse","name":"terrasse 4"},{"zone":"lounge","name":"lounge 1"},{"zone":"lounge","name":"lounge 2"},{"zone":"lounge","name":"lounge 3"},{"zone":"lounge","name":"lounge 4"}],"samples":[{"name":"Salade","category":"Entrées","price":20,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/salade.svg","weight":false,"variant":null},{"name":"Harira","category":"Entrées","price":15,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/harira.svg","weight":false,"variant":null},{"name":"Tajine poulet","category":"Plats","price":45,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/tajine-poulet.svg","weight":false,"variant":null},{"name":"Tajine kefta","category":"Plats","price":48,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/tajine-kefta.svg","weight":false,"variant":null},{"name":"Couscous","category":"Plats","price":50,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/couscous.svg","weight":false,"variant":null},{"name":"Sandwich","category":"Plats","price":25,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/sandwich.svg","weight":false,"variant":null},{"name":"Frites","category":"Plats","price":12,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/frites.svg","weight":false,"variant":null},{"name":"Dessert","category":"Desserts","price":18,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/dessert.svg","weight":false,"variant":null},{"name":"Thé","category":"Boissons","price":8,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/restaurant/the.svg","weight":false,"variant":null},{"name":"Eau","category":"Boissons","price":5,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/restaurant/eau.svg","weight":false,"variant":null}]},"bar":{"width":58,"payments":["cash","card"],"modules":["tables","kitchen","tips"],"tips":true,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Softs","icon":"🥤","vat":"VAT_20","unit":"pièce"},{"name":"Alcools","icon":"🍺","vat":"VAT_20","unit":"pièce"},{"name":"Cocktails","icon":"🍹","vat":"VAT_20","unit":"pièce"}],"tables":[{"zone":"salle","name":"salle 1"},{"zone":"salle","name":"salle 2"},{"zone":"salle","name":"salle 3"},{"zone":"salle","name":"salle 4"},{"zone":"terrasse","name":"terrasse 1"},{"zone":"terrasse","name":"terrasse 2"},{"zone":"terrasse","name":"terrasse 3"},{"zone":"terrasse","name":"terrasse 4"},{"zone":"lounge","name":"lounge 1"},{"zone":"lounge","name":"lounge 2"},{"zone":"lounge","name":"lounge 3"},{"zone":"lounge","name":"lounge 4"}],"samples":[{"name":"Eau","category":"Softs","price":8,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/eau.svg","weight":false,"variant":null},{"name":"Soda","category":"Softs","price":12,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/soda.svg","weight":false,"variant":null},{"name":"Jus","category":"Softs","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/jus.svg","weight":false,"variant":null},{"name":"Café","category":"Softs","price":12,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bar/cafe.svg","weight":false,"variant":null},{"name":"Bière","category":"Alcools","price":25,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/biere.svg","weight":false,"variant":null},{"name":"Vin","category":"Alcools","price":30,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/vin.svg","weight":false,"variant":null},{"name":"Cocktail","category":"Cocktails","price":45,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/cocktail.svg","weight":false,"variant":null},{"name":"Mocktail","category":"Cocktails","price":30,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bar/mocktail.svg","weight":false,"variant":null}]},"hotel":{"width":80,"payments":["cash","card","transfer"],"modules":["rooms","tables","kitchen","tips"],"tips":true,"unit":"pièce","vat":"VAT_10","categories":[{"name":"Chambres","icon":"🛏️","vat":"VAT_10","unit":"pièce"},{"name":"Restauration","icon":"🍽️","vat":"VAT_10","unit":"pièce"},{"name":"Minibar","icon":"🥤","vat":"VAT_20","unit":"pièce"},{"name":"Services","icon":"🛎️","vat":"VAT_10","unit":"pièce"}],"tables":[{"zone":"salle","name":"Chambre 1"},{"zone":"salle","name":"Chambre 2"},{"zone":"salle","name":"Chambre 3"},{"zone":"salle","name":"Chambre 4"}],"samples":[{"name":"Chambre standard","category":"Chambres","price":400,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/chambre-standard.svg","weight":false,"variant":null},{"name":"Chambre double","category":"Chambres","price":550,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/chambre-double.svg","weight":false,"variant":null},{"name":"Petit-déjeuner","category":"Restauration","price":40,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/petit-dejeuner.svg","weight":false,"variant":null},{"name":"Déjeuner","category":"Restauration","price":90,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/dejeuner.svg","weight":false,"variant":null},{"name":"Café","category":"Restauration","price":15,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/cafe.svg","weight":false,"variant":null},{"name":"Eau minibar","category":"Minibar","price":10,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hotel/eau-minibar.svg","weight":false,"variant":null},{"name":"Soda minibar","category":"Minibar","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hotel/soda-minibar.svg","weight":false,"variant":null},{"name":"Pressing","category":"Services","price":30,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/hotel/pressing.svg","weight":false,"variant":null}]},"bakery":{"width":58,"payments":["cash","card"],"modules":["barcode","weight"],"tips":false,"unit":"pièce","vat":"VAT_10","categories":[{"name":"Pain","icon":"🥖","vat":"VAT_10","unit":"pièce"},{"name":"Viennoiseries","icon":"🥐","vat":"VAT_10","unit":"pièce"},{"name":"Pâtisseries","icon":"🍰","vat":"VAT_10","unit":"pièce"},{"name":"Boissons","icon":"☕","vat":"VAT_10","unit":"pièce"}],"tables":[],"samples":[{"name":"Pain","category":"Pain","price":2,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/pain.svg","weight":false,"variant":null},{"name":"Baguette","category":"Pain","price":2.5,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/baguette.svg","weight":false,"variant":null},{"name":"Msemen","category":"Viennoiseries","price":3,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/msemen.svg","weight":false,"variant":null},{"name":"Croissant","category":"Viennoiseries","price":6,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/croissant.svg","weight":false,"variant":null},{"name":"Gâteau","category":"Pâtisseries","price":25,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/gateau.svg","weight":false,"variant":null},{"name":"Millefeuille","category":"Pâtisseries","price":12,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/millefeuille.svg","weight":false,"variant":null},{"name":"Thé","category":"Boissons","price":8,"vat":"VAT_10","unit":"pièce","image":"/shop/starters/bakery/the.svg","weight":false,"variant":null},{"name":"Jus","category":"Boissons","price":10,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/bakery/jus.svg","weight":false,"variant":null}]},"clothing":{"width":80,"payments":["cash","card"],"modules":["barcode","variants"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Homme","icon":"👕","vat":"VAT_20","unit":"pièce"},{"name":"Femme","icon":"👗","vat":"VAT_20","unit":"pièce"},{"name":"Enfant","icon":"🧒","vat":"VAT_20","unit":"pièce"},{"name":"Chaussures","icon":"👟","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"T-shirt","category":"Homme","price":80,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/t-shirt.svg","weight":false,"variant":"M"},{"name":"Chemise","category":"Homme","price":180,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/chemise.svg","weight":false,"variant":"L"},{"name":"Jean","category":"Homme","price":250,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/jean.svg","weight":false,"variant":"42"},{"name":"Robe","category":"Femme","price":220,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/robe.svg","weight":false,"variant":"M"},{"name":"Jupe","category":"Femme","price":150,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/jupe.svg","weight":false,"variant":"M"},{"name":"Ensemble enfant","category":"Enfant","price":120,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/ensemble-enfant.svg","weight":false,"variant":"8 ans"},{"name":"Baskets","category":"Chaussures","price":300,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/baskets.svg","weight":false,"variant":"40"},{"name":"Sandales","category":"Chaussures","price":160,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/clothing/sandales.svg","weight":false,"variant":"38"}]},"cosmetics":{"width":58,"payments":["cash","card"],"modules":["barcode","expiry"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Parfum","icon":"🌸","vat":"VAT_20","unit":"pièce"},{"name":"Soin","icon":"🧴","vat":"VAT_20","unit":"pièce"},{"name":"Maquillage","icon":"💄","vat":"VAT_20","unit":"pièce"},{"name":"Cheveux","icon":"💇","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Parfum","category":"Parfum","price":180,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/parfum.svg","weight":false,"variant":null},{"name":"Eau de toilette","category":"Parfum","price":120,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/eau-de-toilette.svg","weight":false,"variant":null},{"name":"Crème","category":"Soin","price":70,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/creme.svg","weight":false,"variant":null},{"name":"Savon","category":"Soin","price":20,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/savon.svg","weight":false,"variant":null},{"name":"Rouge à lèvres","category":"Maquillage","price":45,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/rouge-a-levres.svg","weight":false,"variant":null},{"name":"Shampoing","category":"Cheveux","price":35,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/shampoing.svg","weight":false,"variant":null},{"name":"Huile cheveux","category":"Cheveux","price":50,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/huile-cheveux.svg","weight":false,"variant":null},{"name":"Déodorant","category":"Soin","price":25,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/cosmetics/deodorant.svg","weight":false,"variant":null}]},"hardware":{"width":80,"payments":["cash","card","credit"],"modules":["barcode"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Outillage","icon":"🔨","vat":"VAT_20","unit":"pièce"},{"name":"Quincaillerie","icon":"🔩","vat":"VAT_20","unit":"pièce"},{"name":"Peinture","icon":"🎨","vat":"VAT_20","unit":"pièce"},{"name":"Droguerie","icon":"🧴","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Marteau","category":"Outillage","price":35,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/marteau.svg","weight":false,"variant":null},{"name":"Tournevis","category":"Outillage","price":20,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/tournevis.svg","weight":false,"variant":null},{"name":"Vis","category":"Quincaillerie","price":8,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/vis.svg","weight":false,"variant":null},{"name":"Serrure","category":"Quincaillerie","price":70,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/serrure.svg","weight":false,"variant":null},{"name":"Cadenas","category":"Quincaillerie","price":25,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/cadenas.svg","weight":false,"variant":null},{"name":"Peinture","category":"Peinture","price":90,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/peinture.svg","weight":false,"variant":null},{"name":"Ampoule","category":"Quincaillerie","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/ampoule.svg","weight":false,"variant":null},{"name":"Détergent","category":"Droguerie","price":18,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/hardware/detergent.svg","weight":false,"variant":null}]},"phone":{"width":58,"payments":["cash","card","transfer"],"modules":["barcode","serial"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Téléphones","icon":"📱","vat":"VAT_20","unit":"pièce"},{"name":"Accessoires","icon":"🎧","vat":"VAT_20","unit":"pièce"},{"name":"Recharges","icon":"💳","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Smartphone","category":"Téléphones","price":1500,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/smartphone.svg","weight":false,"variant":null},{"name":"Écouteurs","category":"Accessoires","price":80,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/ecouteurs.svg","weight":false,"variant":null},{"name":"Coque","category":"Accessoires","price":30,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/coque.svg","weight":false,"variant":null},{"name":"Chargeur","category":"Accessoires","price":50,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/chargeur.svg","weight":false,"variant":null},{"name":"Câble","category":"Accessoires","price":25,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/cable.svg","weight":false,"variant":null},{"name":"Verre","category":"Accessoires","price":40,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/verre.svg","weight":false,"variant":null},{"name":"Powerbank","category":"Accessoires","price":120,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/powerbank.svg","weight":false,"variant":null},{"name":"Recharge","category":"Recharges","price":20,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/phone/recharge.svg","weight":false,"variant":null}]},"parapharmacy":{"width":80,"payments":["cash","card"],"modules":["barcode","expiry"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Hygiène","icon":"🧴","vat":"VAT_20","unit":"pièce"},{"name":"Soin","icon":"🌿","vat":"VAT_20","unit":"pièce"},{"name":"Bébé","icon":"🍼","vat":"VAT_20","unit":"pièce"},{"name":"Compléments","icon":"💊","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Gel hydroalcoolique","category":"Hygiène","price":18,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/gel-hydroalcoolique.svg","weight":false,"variant":null},{"name":"Crème solaire","category":"Soin","price":70,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/creme-solaire.svg","weight":false,"variant":null},{"name":"Shampoing","category":"Hygiène","price":35,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/shampoing.svg","weight":false,"variant":null},{"name":"Couches","category":"Bébé","price":60,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/couches.svg","weight":false,"variant":null},{"name":"Lingettes","category":"Bébé","price":20,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/lingettes.svg","weight":false,"variant":null},{"name":"Vitamines","category":"Compléments","price":80,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/vitamines.svg","weight":false,"variant":null},{"name":"Thermomètre","category":"Soin","price":45,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/thermometre.svg","weight":false,"variant":null},{"name":"Pansements","category":"Soin","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/parapharmacy/pansements.svg","weight":false,"variant":null}]},"other":{"width":80,"payments":["cash","card","transfer","cheque","credit"],"modules":["barcode","credit"],"tips":false,"unit":"pièce","vat":"VAT_20","categories":[{"name":"Général","icon":"🏷️","vat":"VAT_20","unit":"pièce"},{"name":"Services","icon":"🛠️","vat":"VAT_20","unit":"pièce"}],"tables":[],"samples":[{"name":"Article","category":"Général","price":20,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/article.svg","weight":false,"variant":null},{"name":"Accessoire","category":"Général","price":15,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/accessoire.svg","weight":false,"variant":null},{"name":"Consommable","category":"Général","price":10,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/consommable.svg","weight":false,"variant":null},{"name":"Boisson","category":"Général","price":8,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/boisson.svg","weight":false,"variant":null},{"name":"Service","category":"Services","price":50,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/service.svg","weight":false,"variant":null},{"name":"Pack","category":"Général","price":40,"vat":"VAT_20","unit":"pièce","image":"/shop/starters/other/pack.svg","weight":false,"variant":null}]}}$preset$::jsonb;
  v_key text := lower(btrim(coalesce(p_preset, '')));
  v_preset jsonb;
  v_category jsonb;
  v_sample jsonb;
  v_table jsonb;
  v_name text;
  v_zone text;
  v_unit text;
  v_vat text;
  v_rate numeric;
  v_ht numeric;
  v_ttc numeric;
  v_unit_id uuid;
  v_tax_id uuid;
  v_category_id uuid;
  v_added_categories integer := 0;
  v_added_samples integer := 0;
  v_added_tables integer := 0;
  v_profile jsonb;
begin
  if auth.uid() is null or p_org is null or not app_private.is_org_member(p_org) then
    raise exception 'SHOP_MEMBERSHIP_REQUIRED' using errcode = '42501';
  end if;
  if not app_private.shop_can_manage_tables(p_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(p_org);
  if app_private.is_operator_org_member(p_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;

  if v_key = 'snack' then
    v_key := 'restaurant';
  end if;
  v_preset := v_catalog -> v_key;
  if v_preset is null then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;
  if (v_preset->>'width')::integer not in (58, 80) then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;

  v_profile := jsonb_build_object(
    'id', v_key,
    'modules', v_preset->'modules',
    'payments', v_preset->'payments',
    'ticketWidth', (v_preset->>'width')::integer,
    'tips', coalesce((v_preset->>'tips')::boolean, false),
    'defaultUnit', v_preset->>'unit',
    'defaultVat', v_preset->>'vat',
    'categories', (
      select coalesce(jsonb_agg(jsonb_build_object('name', category.item->>'name', 'icon', category.item->>'icon')), '[]'::jsonb)
      from jsonb_array_elements(v_preset->'categories') as category(item)
    ),
    'fields', jsonb_build_object(
      'barcode', v_preset->'modules' ? 'barcode',
      'weight', v_preset->'modules' ? 'weight',
      'pack', v_preset->'modules' ? 'packs',
      'variant', v_preset->'modules' ? 'variants',
      'serial', v_preset->'modules' ? 'serial',
      'expiry', v_preset->'modules' ? 'expiry',
      'wholesale', v_preset->'modules' ? 'packs'
    )
  );

  insert into public.shop_settings (organization_id, business_type, ticket_width_mm, preset_profile, updated_at)
  values (p_org, v_key, (v_preset->>'width')::integer, v_profile, now())
  -- business_type changes when the owner picks another type.
  -- ticket_width_mm is written only on the first insert. A re-apply keeps it.
  on conflict (organization_id) do update
    set business_type = excluded.business_type,
        preset_profile = excluded.preset_profile,
        updated_at = now();

  for v_category in select category.item from jsonb_array_elements(v_preset->'categories') as category(item)
  loop
    v_name := btrim(coalesce(v_category->>'name', ''));
    if v_name = '' then continue; end if;
    if exists (
      select 1 from public.product_categories
      where organization_id = p_org
        and lower(btrim(name)) = lower(v_name)
        and archived_at is null
        and status = 'active'
        and is_active
    ) then
      continue;
    end if;
    begin
      insert into public.product_categories (organization_id, name, status, type)
      values (p_org, v_name, 'active', 'product');
      v_added_categories := v_added_categories + 1;
    exception when unique_violation then
      null;
    end;
  end loop;

  for v_table in select place.item from jsonb_array_elements(coalesce(v_preset->'tables', '[]'::jsonb)) as place(item)
  loop
    v_zone := v_table->>'zone';
    v_name := btrim(coalesce(v_table->>'name', ''));
    if v_zone not in ('salle', 'terrasse', 'lounge') or v_name = '' then continue; end if;
    if exists (
      select 1 from public.shop_tables
      where organization_id = p_org and zone = v_zone and lower(btrim(name)) = lower(v_name)
    ) then
      continue;
    end if;
    begin
      insert into public.shop_tables (organization_id, zone, name, status)
      values (p_org, v_zone, v_name, 'free');
      v_added_tables := v_added_tables + 1;
    exception when unique_violation then
      null;
    end;
  end loop;

  if coalesce(p_with_samples, false) then
    for v_sample in select sample.item from jsonb_array_elements(v_preset->'samples') as sample(item)
    loop
      v_name := btrim(coalesce(v_sample->>'name', ''));
      if v_name = '' then continue; end if;
      if exists (
        select 1 from public.products
        where organization_id = p_org
          and archived_at is null
          and app_private.shop_fold_product_name(name) = app_private.shop_fold_product_name(v_name)
      ) then
        continue;
      end if;
      v_unit := coalesce(nullif(v_sample->>'unit', ''), 'pièce');
      v_vat := coalesce(v_sample->>'vat', 'VAT_20');
      if v_vat not in ('VAT_0', 'VAT_7', 'VAT_10', 'VAT_14', 'VAT_20', 'VAT_EXEMPT') then
        v_vat := 'VAT_20';
      end if;
      v_rate := case v_vat when 'VAT_7' then 7 when 'VAT_10' then 10 when 'VAT_14' then 14 when 'VAT_20' then 20 else 0 end;
      v_ttc := round(greatest(coalesce((v_sample->>'price')::numeric, 0), 0), 2);
      v_ht := round(v_ttc * 100 / (100 + v_rate), 2);
      v_unit_id := null;
      select unit.id into v_unit_id
      from public.units as unit
      where unit.organization_id = p_org
        and lower(unit.symbol) = lower(v_unit)
        and unit.archived_at is null
        and unit.status = 'active'
        and unit.is_active
      order by unit.created_at
      limit 1;
      if v_unit_id is null and v_unit in ('pièce', 'kg', 'g', 'L') then
        begin
          insert into public.units (organization_id, name, symbol, status)
          values (p_org, v_unit, v_unit, 'active');
        exception when unique_violation then
          null;
        end;
        select unit.id into v_unit_id
        from public.units as unit
        where unit.organization_id = p_org
          and lower(unit.symbol) = lower(v_unit)
          and unit.archived_at is null
          and unit.status = 'active'
          and unit.is_active
        limit 1;
      end if;
      v_tax_id := null;
      select rate.id into v_tax_id
      from public.tax_rates as rate
      where rate.code = v_vat
        and rate.archived_at is null
        and (rate.organization_id = p_org or rate.organization_id is null)
      order by (rate.organization_id is not distinct from p_org) desc
      limit 1;
      v_category_id := null;
      select category.id into v_category_id
      from public.product_categories as category
      where category.organization_id = p_org
        and lower(btrim(category.name)) = lower(btrim(coalesce(v_sample->>'category', '')))
        and category.archived_at is null
        and category.status = 'active'
        and category.is_active
      limit 1;
      begin
        insert into public.products (
          organization_id, type, name, description, category_id, unit_id,
          purchase_price, sale_price, sale_price_ht, sale_price_ttc, purchase_price_ht,
          tax_rate_id, track_stock, is_sellable, status, sold_by_weight,
          shop_image_url, shop_variant
        ) values (
          p_org, 'product', v_name, 'Prix indicatif, à modifier.', v_category_id, v_unit_id,
          0, v_ht, v_ht, v_ttc, 0,
          v_tax_id, false, true, 'active', coalesce((v_sample->>'weight')::boolean, false),
          nullif(v_sample->>'image', ''), nullif(btrim(coalesce(v_sample->>'variant', '')), '')
        );
        v_added_samples := v_added_samples + 1;
      exception when unique_violation then
        null;
      end;
    end loop;
  end if;

  return jsonb_build_object(
    'preset', v_key,
    'categoriesAdded', v_added_categories,
    'samplesAdded', v_added_samples,
    'tablesAdded', v_added_tables
  );
end
$fn$;

revoke all on function public.shop_apply_preset(uuid, text, boolean) from public, anon;
grant execute on function public.shop_apply_preset(uuid, text, boolean) to authenticated;

create or replace function public.shop_save_business_type(p_type text)
returns void
language plpgsql
security definer
set search_path = public, app_private
as $save$
declare v_org uuid := app_private.shop_org();
begin
  if v_org is null or not app_private.shop_can_manage_tables(v_org) then
    raise exception 'SHOP_OWNER' using errcode = '42501';
  end if;
  perform app_private.shop_actor(v_org);
  if app_private.is_operator_org_member(v_org) then
    raise exception 'SHOP_OPERATOR' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('grocery', 'superette', 'cafe', 'restaurant', 'bar', 'snack', 'hotel', 'bakery', 'clothing', 'cosmetics', 'hardware', 'phone', 'parapharmacy', 'other') then
    raise exception 'SHOP_SETTINGS' using errcode = '22023';
  end if;
  insert into public.shop_settings (organization_id, business_type, updated_at)
  values (v_org, p_type, now())
  on conflict (organization_id) do update
    set business_type = excluded.business_type,
        updated_at = now();
end
$save$;

revoke all on function public.shop_save_business_type(text) from public, anon;
grant execute on function public.shop_save_business_type(text) to authenticated;

notify pgrst, 'reload schema';

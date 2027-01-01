# Inspiration et style éditorial

 *Figure : Environnement de travail technologique moderne (ordinateurs, tablette) illustrant l’esprit EdTech épuré et professionnel recherché.* Le logo « IMO » s’appuie sur un lettrage « grotesk » géométrique – c’est-à-dire un sans‑serif linéaire aux proportions mathématiques. On dessine les lettres I, M, O sur une grille stricte (rectangles et cercles) avec des coins légèrement arrondis pour adoucir le style. La police évoque un design sérieux et académique, non enfantin. 

La personnification reste très subtile : on intègre de minuscules « pupilles » ou fentes géométriques dans les lettres pour suggérer un regard, et on fait cligner du « O » d’un « clin d’œil » sec. Aucune bouche ni membre, aucun élément cartoon : l’expression provient uniquement de ces micro-détails. Par exemple, le « O » peut comporter un petit segment rotatif simulant un œil qui s’ouvre et se ferme. 

La palette de couleurs est définie par variables CSS pour les thèmes clair et sombre : fond ardoise/anthracite, texte blanc cassé ou bleu marine, accent or/ambre mat. On détecte la préférence système avec `@media (prefers-color-scheme)`, par exemple :  
```css
:root {
  --bg: #f8f7f2; --fg: #2f3e4e; --accent: #c89b4e;
}
@media (prefers-color-scheme: dark) {
  :root { --bg: #2f3e4e; --fg: #f8f7f2; --accent: #c89b4e; }
}
```
Ainsi les SVG utilisent `fill="var(--fg)"`, etc. On veille également aux contrastes et à une apparence cohérente haute fidélité. 

## 1. Logo principal animé et « parlant »

La variante **hero/header** associe l’SVG du logo et des bulles de dialogue. L’idée est une séquence synchronisée où « I », « M » et « O » parlent chacun à leur tour (3 répliques de 6–8 mots), avec une surbrillance discrète du locuteur. Techniquement, on peut implémenter ceci par des animations CSS ou SMIL dans l’SVG. Par exemple :

```html
<div class="logo-container">
  <svg id="logo-hero" viewBox="0 0 200 50" xmlns="http://www.w3.org/2000/svg">
    <!-- Lettre I -->
    <g id="letter-I">
      <rect x="5" y="5" width="5" height="40" rx="1" fill="var(--fg)" />
      <!-- Pupille subtile -->
      <rect x="6" y="20" width="3" height="3" fill="var(--accent)">
        <!-- Animation SMIL de petite largeur pour clignotement -->
        <animate attributeName="width" from="3" to="0" begin="I.talk" dur="0.5s" fill="freeze" />
      </rect>
    </g>
    <!-- Lettre M (exemple d’un tracé) -->
    <g id="letter-M">
      <path d="M20,45 L20,5 L30,30 L40,5 L40,45" stroke="var(--fg)" stroke-width="5" fill="none" />
      <rect x="24" y="20" width="3" height="3" fill="var(--accent)">
        <animate attributeName="height" from="3" to="0" begin="M.talk" dur="0.5s" fill="freeze" />
      </rect>
    </g>
    <!-- Lettre O -->
    <g id="letter-O">
      <circle cx="70" cy="25" r="20" stroke="var(--fg)" stroke-width="5" fill="none" />
      <!-- Oeil gauche -->
      <rect x="62" y="20" width="4" height="4" rx="2" fill="var(--accent)">
        <animateTransform attributeName="transform" type="rotate" from="0 64 22" to="-20 64 22"
                          begin="O.talk" dur="0.2s" fill="freeze" />
        <animateTransform attributeName="transform" type="rotate" from="-20 64 22" to="0 64 22"
                          begin="O.talk+0.2s" dur="0.2s" fill="freeze" />
      </rect>
    </g>
  </svg>
  <div class="speech-bubble" id="bubble-I">Bienvenue sur IMO !</div>
  <div class="speech-bubble" id="bubble-M">Des maths pour tous.</div>
  <div class="speech-bubble" id="bubble-O">Osez la rigueur.</div>
  <div class="controls">
    <button id="replay">▶️ Rejouer</button>
    <button id="theme-toggle">🌓 Thème</button>
    <button id="copy-svg">📋 Copier SVG</button>
  </div>
</div>
```

- **Animation** : On applique des animations clés (`@keyframes` ou `<animate>` SMIL) aux groupes `<g>` pour que le locuteur prenne de l’ampleur ou un léger « glow » quand il parle. Par exemple, avec CSS :
  ```css
  @keyframes speak {
    0%,100% { transform: scale(1); }
    50% { transform: scale(1.1); opacity: 1; }
  }
  #letter-I { animation: speak 3s infinite ease-in-out; }
  /* on peut décaler les débuts pour M, O */
  ```
  Le timing (timing-function `cubic-bezier(.25,.1,.25,1)`) doit être fluide. La recommandation W3C est d’utiliser SMIL pour animer l’SVG, mais on peut aussi utiliser les animations CSS/Pseudo pour les sprites.

- **Bulles de dialogue** : Chaque bulle est un élément `<div>` (ou `<text>` SVG) positionné juste en dessous du logo, utilisant `position: absolute` pour ne pas chevaucher le SVG. Elles sont stylisées de façon épurée (ex. fond semi-transparent, bord arrondi). La bulle active est affichée synchronisée au discours (via JavaScript ou via `begin="I.talk"` déclencheur sur l’animation SMIL). Par exemple, `begin="letter-I.click"` ou contrôle JS. 

- **Accessibilité** : On intègre un contrôle `@media (prefers-reduced-motion: reduce)` pour annuler les animations si l’utilisateur a indiqué préférez réduire le mouvement. Ainsi, en CSS on pourra faire : `@media (prefers-reduced-motion: reduce) { svg * { animation: none !important; } }`. Les animations restent subtiles pour ne pas gêner, mais cette règle veille à en supprimer la plupart selon les recommandations d’accessibilité.

- **Contrôles** : Le bouton *Replay* relance l’animation (par exemple en réinitialisant les classes CSS ou en re-dessinant le SVG). Le toggle de thème (clair/sombre) ajoute/enlève une classe sur `<html>` ou `<body>` pour basculer les variables CSS (voir ci-dessus). Le bouton *Copier le SVG* utilise l’API Clipboard : il peut copier la chaîne SVG directement. Cette logique JS est simple et complémentaire au SVG pur.

## 2. Logo petit statique (Navbar/Footer)

Pour les barres de navigation ou pieds de page (~24–40px de hauteur), on fournit une version figée du logo sans animation ni bulles. Le SVG doit rester net : on épaissit un peu les traits (`stroke-width=2` ou plus selon le rendu) pour compenser la réduction. Par exemple :

```html
<svg viewBox="0 0 100 40" width="100" height="40" xmlns="http://www.w3.org/2000/svg">
  <g id="IMO-small" fill="var(--fg)">
    <!-- Lettre I -->
    <rect x="5" y="5" width="5" height="30" rx="1" />
    <!-- Lettre M (forme simplifiée) -->
    <path d="M20,35 L20,5 L30,20 L40,5 L40,35" stroke="var(--fg)" stroke-width="4" fill="none" />
    <!-- Lettre O (cercle épais) -->
    <circle cx="75" cy="20" r="15" stroke="var(--fg)" stroke-width="4" fill="none" />
    <!-- On retire les pupilles/détails inutiles -->
  </g>
</svg>
```

Chaque lettre est représentée par des formes simples. On utilise un seul `<svg>` autonome (pas besoin de conteneur HTML supplémentaire) pour simplifier l’intégration (« copy-paste »). On vérifie l’apparence à la bonne hauteur en testant sur des écrans réels : l’épaisseur de trait plus prononcée garantit la lisibilité à 24px. Ce SVG est responsive grâce au `viewBox` exact et peut être stylisé (par ex. en changeant `fill="var(--fg)"` au besoin). 

## 3. Animation de chargement (Spinner)

Pour l’état de chargement, on crée une animation en boucle fluide des lettres I→M→O. Pas de JavaScript nécessaire : on peut employer soit CSS keyframes soit SMIL (pour rester dans le SVG) avec `repeatCount="indefinite"`. Par exemple, un effet de pulsation séquentielle :

```css
@keyframes pulse {
  0%,100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}
#letter-I { animation: pulse 1.2s infinite ease-in-out; }
#letter-M { animation: pulse 1.2s infinite ease-in-out 0.4s; }
#letter-O { animation: pulse 1.2s infinite ease-in-out 0.8s; }
```

Ou en SMIL dans l’SVG :
```svg
<g id="letter-I">
  <!-- ... -->
  <animateTransform attributeName="transform" type="scale"
    values="1;1.2;1" dur="1.2s" repeatCount="indefinite"/>
</g>
<g id="letter-M" transform="translate(20,0)">
  <!-- ... -->
  <animateTransform attributeName="transform" type="scale"
    values="1;1.2;1" dur="1.2s" begin="0.4s" repeatCount="indefinite"/>
</g>
<g id="letter-O" transform="translate(60,0)">
  <!-- ... -->
  <animateTransform attributeName="transform" type="scale"
    values="1;1.2;1" dur="1.2s" begin="0.8s" repeatCount="indefinite"/>
</g>
```

Ainsi les lettres « fluent » l’une après l’autre. On pourrait aussi animer une rotation du « O » (ex. avec `<animateTransform type="rotate">`) pour varier. L’important est la simplicité : poids minime (uniquement SVG+CSS), et de nouveau on prend `prefers-reduced-motion` en compte pour que cette boucle puisse être arrêtée si nécessaire. 

## 4. Favicon / Icône d’application (16×16, 32×32)

À très petite échelle, il faut épurer radicalement. Idéalement on fournit deux SVG carrés (32px et 16px), ou un seul SVG 32×32 qui s’affiche bien à 16×16. Les détails fins (pupilles, formes complexes) sont supprimés. Par exemple, on peut choisir de ne représenter qu’une lettre stylisée ou un symbole abstrait combinant « I », « M », et « O ». Les traits sont très épais et alignés sur la grille de pixels pour éviter le flou. Exemple ultra-simplifié (pseudo‑code) :

```svg
<svg viewBox="0 0 32 32" width="32" height="32" xmlns="http://www.w3.org/2000/svg">
  <!-- Exemple: un ensemble de formes très basiques -->
  <rect x="2" y="2" width="4" height="28" fill="#2f3e4e" rx="1"/>
  <path d="M12,30 L16,10 L20,30" stroke="#2f3e4e" stroke-width="4" fill="none"/>
  <circle cx="26" cy="16" r="6" stroke="#2f3e4e" stroke-width="4" fill="none"/>
</svg>
```

Cet exemple ne contient aucun micro-détail et « scanne » bien à 16px. Dans la pratique, on vérifiera pixel par pixel : si nécessaire, on fournira un dessin légèrement différent pour 16px (parfois on laisse tomber le « I » et ne fait que le « M » ou vice versa). Le rendu final doit rester « pixel-perfect » : aucune antialiasing visible, avec le contraste fort des couleurs CSS. 

Chaque variante utilise un `viewBox` précis pour s’adapter à sa taille prévue (par ex. `viewBox="0 0 100 40"` ou `viewBox="0 0 32 32"`), garantissant la responsivité. Le code SVG est commenté et sémantique, avec des IDs clairs (`id="letter-I"`…). Les styles sont séparés (CSS ou attributs `style`/`class`) pour faciliter l’intégration. 

**Bibliographie et bonnes pratiques :** Nous nous appuyons sur les recommandations MDN/W3C : le média `prefers-reduced-motion` pour gérer les animations, `prefers-color-scheme` pour détecter clair/sombre, et l’usage de SMIL pour l’animation SVG lorsque possible. La notion de police « grotesk » utilisée dans le brief est confirmée par la terminologie typographique. 

Les extraits de code ci-dessus sont prêts à être intégrés dans une application web. Ils montrent les structures `<svg>`, `<g>`, les attributs `viewBox`, et les animations CSS/SMIL nécessaires, accompagnés de commentaires en français. Les variables CSS permettent de contrôler le thème global, et chaque bloc est conçu pour être copié‑collé facilement.  


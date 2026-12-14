# Tekninen Määrittely - Elokuvasovellus & Yhteisöalusta

## 1. Järjestelmän Arkkitehtuuriratkaisut

Järjestelmä toteutetaan kolmikerroksisena kontitettuna verkkosovelluksena, joka hyödyntää mikro- tai monoliittipalveluarkkitehtuuria (kontitettu monoliitti).

- **Käyttöliittymäkerros (Frontend):** React (SPA), joka toimii käyttäjän selaimessa ja viestii Express-backendin kanssa REST API:n kautta.
- **Sovelluslogiikkakerros (Backend):** Node.js + Express -palvelin, joka käsittelee autentikoinnin, liiketoimintalogiikan (ryhmät, arvostelut, listat) ja ulkoiset rajapintakutsut.
- **Tietovarastokerros (Database):** PostgreSQL-relaatiotietokanta sekä TMDB API:sta haettavan datan on-demand-välimuisti (Read-Through Cache).
- **Kontitus ja Kontinohjaus (DevOps):** Docker ja Docker Compose paikallisessa kehityksessä, GitHub Actions CI/CD -putki sekä julkaisu Azure App Service / Container Instance -ympäristöön.

---

## 2. Teknologiavalinnat

### 2.1 Ohjelmointikielet ja Suoritusympäristöt

- **Frontend:** JavaScript (React)
- **Backend:** Node.js (JavaScript)
- **Tietokanta:** SQL (PostgreSQL)

### 2.2 Frameworkit ja Keskeiset Kirjastot

- **Frontend-kirjastot:**
  - React.js (Käyttöliittymä)
  - React Router (Sivunsisäinen reititys)
  - Axios / Fetch API (API-pyynnöt)
  - Tailwind CSS (Tyylittely ja responsiivisuus)
- **Backend-kirjastot:**
  - Express.js (HTTP-palvelin ja REST-reitit)
  - `pg` / `node-postgres` (Tietokantayhteydet)
  - `bcrypt` (Salasanojen hajautus)
  - `jsonwebtoken` (JWT-pohjainen sessiohallinta)
  - `dotenv` (Ympäristömuuttujat)
  - `nodemailer` (Sähköpostiviestien lähetys SMTP-palvelimen kautta)

### 2.3 Ympäristöt ja Infrastruktuuri

- **Kehitysympäristö:** Docker & Docker Compose
- **CI/CD:** GitHub Actions
- **Pilvialusta:** Azure App Service / Azure Database for PostgreSQL

---

## 3. Tietokantasuunnittelu

Tietokantana toimii PostgreSQL. Järjestelmässä hyödynnetään `movies`-taulua välimuistina TMDB API:sta haettaville elokuville suorituskyvyn optimoimiseksi.

### Tietokantakaavio

```mermaid
erDiagram
    users {
        int id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        boolean two_factor_enabled
        timestamptz created_at
    }

    password_reset_tokens {
        int id PK
        int user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }

    groups {
        int id PK
        varchar name
        text description
        group_type_enum type
        int creator_id FK
        timestamptz created_at
    }

    group_members {
        int id PK
        int group_id FK
        int user_id FK
        group_role_enum role
        member_status_enum status
    }

    lists {
        int id PK
        varchar title
        owner_type_enum owner_type
        int owner_id
        boolean is_public_link
        visibility_type_enum visibility
        timestamptz created_at
    }

    list_groups {
        int list_id PK
        int group_id PK
        timestamptz shared_at
    }

    list_movies {
        int id PK
        int list_id FK
        int tmdb_movie_id
        int added_by FK
        timestamptz added_at
    }

    reviews {
        int id PK
        int user_id FK
        int tmdb_movie_id
        decimal rating
        text comment
        visibility_type_enum visibility
        timestamptz created_at
    }

    suggestions {
        int id PK
        int group_id FK
        int author_id FK
        int tmdb_movie_id
        text description_md "max 5000 characters"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        int deleted_by FK
    }

    suggestion_replies {
        int id PK
        int suggestion_id FK
        int author_id FK
        text body_md "1-5000 trimmed characters"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
        int deleted_by FK
    }

    suggestion_interests {
        int suggestion_id PK, FK
        int user_id PK, FK
        timestamptz created_at
    }

    users ||--o{ password_reset_tokens : "requests"
    users ||--o{ groups : "creates"
    users ||--o{ group_members : "joins"
    groups ||--o{ group_members : "contains"
    users |o..o{ lists : "owns_user"
    groups |o..o{ lists : "owns_group"
    lists ||--o{ list_groups : "shared_with"
    groups ||--o{ list_groups : "receives_shared"
    lists ||--o{ list_movies : "contains"
    users ||--o{ list_movies : "adds"
    users ||--o{ reviews : "writes"
    groups ||--o{ suggestions : "contains"
    users ||--o{ suggestions : "writes"
    suggestions ||--o{ suggestion_replies : "has"
    users ||--o{ suggestion_replies : "writes"
    suggestions ||--o{ suggestion_interests : "receives"
    users ||--o{ suggestion_interests : "marks"
```

### Ryhmäehdotusten taulut

| Taulu                  | Kentät                                                                                                                   | Rajoitteet ja toiminta                                                                                                                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `suggestions`          | `id`, `group_id`, `author_id`, `tmdb_movie_id`, `description_md`, `created_at`, `updated_at`, `deleted_at`, `deleted_by` | `id` on pääavain. Ryhmä- ja tekijäviitteet viittaavat `groups`- ja `users`-tauluihin. Kuvaus on enintään 5000 merkkiä. Poisto on pehmeä; `deleted_at` ja `deleted_by` tallentavat poistoajan ja poistajan. Listausta varten on osittainen indeksi `(group_id, created_at DESC, id DESC)` vain poistamattomille ehdotuksille. |
| `suggestion_replies`   | `id`, `suggestion_id`, `author_id`, `body_md`, `created_at`, `updated_at`, `deleted_at`, `deleted_by`                    | Ehdotus- ja tekijäviitteet viittaavat `suggestions`- ja `users`-tauluihin. Vastauksen tekstin reunavälilyönnit poistettuna pituuden tulee olla 1–5000 merkkiä. Poisto on pehmeä. Vastaukset haetaan indeksillä `(suggestion_id, created_at, id)`, joka kattaa poistamattomat rivit.                                          |
| `suggestion_interests` | `suggestion_id`, `user_id`, `created_at`                                                                                 | `(suggestion_id, user_id)` on yhdistelmäpääavain ja molemmat kentät ovat viiteavaimia. Yhdistelmäavain takaa enintään yhden kiinnostusmerkinnän käyttäjältä yhtä ehdotusta kohden. Kiinnostuneiden määrä lasketaan kyselyssä eikä sitä tallenneta erillisenä laskurina.                                                      |

Ehdotukseen liittyvät vastaukset ja kiinnostusmerkinnät poistuvat tietokannasta,
jos ehdotus poistetaan pysyvästi viiteavaimen `ON DELETE CASCADE` -toiminnon
seurauksena. Sovelluksen tavallinen poisto on kuitenkin pehmeä, joten sisältö
suodatetaan tavallisista hauista `deleted_at`-kentän perusteella. TMDB-elokuvan
tietoja ei kopioida näihin tauluihin, vaan ne haetaan TMDB-rajapinnasta.

### Listan näkyvyyden CHECK-rajoite

Seuraava rajoite määrittää listan omistajatyypin ja näkyvyyden sallitut yhdistelmät:

```sql
CONSTRAINT chk_list_owner_visibility
CHECK (
  (
    owner_type = 'user'
    AND visibility IN ('private', 'shared', 'public')
  )
  OR
  (
    owner_type = 'group'
    AND visibility IN ('private', 'public')
  )
)
```

Rajoite sallii käyttäjän omistamalle listalle seuraavat näkyvyysarvot:

- `private`: lista näkyy vain omistajalle
- `shared`: lista näkyy omistajalle ja valittujen ryhmien jäsenille
- `public`: lista on julkinen

Rajoite sallii ryhmän omistamalle listalle seuraavat näkyvyysarvot:

- `private`: lista näkyy vain ryhmän jäsenille
- `public`: lista on julkinen

Rajoite estää ryhmän omistamaa listaa käyttämästä `shared`-näkyvyysarvoa.

`list_groups`-taulua käytetään vain silloin, kun käyttäjän omistama lista jaetaan yhdelle tai useammalle ryhmälle. Ryhmän omistaman listan ryhmä määritetään edelleen `lists.owner_id`-kentässä.

---

## 4. Käyttöliittymäsuunnittelu Teknisellä Tasolla

Käyttöliittymä toteutetaan yksisivuisena sovelluksena (Single Page Application, SPA) Reactilla.

- **Tilanhallinta (State Management):**
  - Globaali tila: Käyttäjän kirjautumistieto (JWT Token, User Profile) toteutetaan React Context API:lla.
  - Paikallinen tila: Hakukentät, lomaketiedot ja näkymäkohtaiset valinnat `useState`- ja `useReducer`-koukuilla.
- **Reititys (React Router):**
  - `/` - Etusivu (Hakupalkki, trendaavat elokuvat, uusimmat arvostelut)
  - `/movie/:id` - Elokuvan yksityiskohtasivu
  - `/groups` - Ryhmien selaus ja luonti
  - `/groups/:id` - Ryhmäsivu (jäsenet, ryhmän yhteiset listat)
  - `/profile` - Käyttäjän omat tiedot, omat listat ja arvostelut
  - `/login` & `/register` - Autentikointisivut
  - `/reset-password` - Salasanan palautus
- **Kuvanlataus ja CDN-integraatio:**
  - Postereita ei ladata omalle palvelimelle, vaan selaimelle muodostetaan kuvaosoitteet TMDB:n CDN-pohjaosoitteen ja kantaan

### Käyttöliittymäsuunnitelma

## ![Kaavio](KäyttöliittymäMalli.drawio.svg)

## 5. Rajapinnat (API:t) ja Integraatiot

### 5.1 Sisäinen REST API (Express)

- **Autentikointi:**
  - `POST /api/auth/register` - Rekisteröinti
  - `POST /api/auth/login` - Kirjautuminen (palauttaa JWT-tokenin)
  - `POST /api/auth/forgot-password` - Salasanan palautuslinkin lähetys sähköpostiin
  - `POST /api/auth/reset-password` - Uuden salasanan asettaminen tokenilla
- **Elokuvat & Haku:**
  - `GET /api/movies/search?q=query` - Elokuvahaku (tarkistaa kannan, tarvittaessa tekee TMDB-kutsun ja tallentaa kantaan)
  - `GET /api/movies/:id` - Elokuvan yksityiskohdat
- **Ryhmät:**
  - `GET /api/groups` - Hae ryhmät
  - `POST /api/groups` - Luokse uusi ryhmä
  - `POST /api/groups/:id/join` - Hae ryhmän jäsenyyttä
- **Ryhmien leffaehdotukset:**
  - `GET /api/groups/:groupId/suggestions` - Hae ryhmän ehdotukset
  - `POST /api/groups/:groupId/suggestions` - Luo ehdotus
  - `GET /api/suggestions/:suggestionId` - Hae ehdotus ja sen vastaukset
  - `PATCH /api/suggestions/:suggestionId` ja `DELETE /api/suggestions/:suggestionId` - Muokkaa tai poista ehdotus
  - `POST /api/suggestions/:suggestionId/replies` - Lisää vastaus
  - `PATCH /api/suggestions/:suggestionId/replies/:replyId` ja `DELETE /api/suggestions/:suggestionId/replies/:replyId` - Muokkaa tai poista vastaus
  - `PUT /api/suggestions/:suggestionId/interest` ja `DELETE /api/suggestions/:suggestionId/interest` - Lisää tai poista käyttäjän kiinnostusmerkintä
- **Listat & Arvostelut:**
  - `POST /api/lists` - Luokse lista (kayttaja tai ryhma)
  - `POST /api/reviews` - Tallenna arvostelu (`private`, `group`, `public`)

### 5.2 Ulkoiset Integraatiot

- **TMDB API (The Movie Database):**
  - Haetaan elokuvien perustiedot, hakutulokset ja teatteritiedot.
  - Backend tekee kutsut hyödyntäen `TMDB_API_KEY`-ympäristömuuttujaa.

- **SMTP / Sähköpostipalvelu:**
  - Käytetään transaktionaalisten sähköpostien (kuten salasanan palautuslinkkien) lähettämiseen Nodemailerilla.
  - Yhteys- ja lähettäjätiedot (esim. SMTP-palvelin, portti, tunnukset ja lähettäjäosoite) määritetään ympäristömuuttujilla.

---

## 6. Moduulit, Komponentit ja Riippuvuudet

```
[ React UI Komponentit ]
       │
       ▼ (HTTP / REST API)
[ Express Controller -kerros ]
       │
       ├────────────────────────┐
       ▼                        ▼
[ Service -kerros ]     [ TMDB API Client ]
       │                        │
       ▼                        │ (Ainoastaan kun kanta ei sisällä dataa)
[ Database Data Mapper ]        │
       │                        │
       ▼                        │
[ PostgreSQL Tietokanta ] ◄─────┘
```

1. **Auth Module:** Vastaa käyttäjien tunnistamisesta, salasanojen cryptauksesta ja JWT-tokenien luonnista.
2. **Movie Engine & Cache Module:** Hoitaa haut PostgreSQL-tietokannasta sekä varayhteyden TMDB API:in.
3. **Group & Social Module:** Hallinnoi ryhmäyhteyksiä, rooleja (`admin`/`member`) ja näkyvyysasetuksia.
4. **Review & List Module:** Käsittelee elokuvien lisäämisen listoille ja suorittaa näkyvyystarkistukset arvosteluille.

---

## 7. Tietoturvaratkaisut

- **Salasanojen Suojaus:** Salasanat hajautetaan (hash) käyttäen `bcrypt`-kirjastoa riittävällä suolaustasolla ennen tietokantaan tallennusta.
- **Sessiohallinta:** JWT (JSON Web Token) tallennetaan turvallisesti käyttäjän selaimeen (HTTPOnly Cookie tai Secure LocalStorage).
- **Syötteiden Validointi ja SQL-injektio:** Kaikki tietokantakyselyt toteutetaan parametrisoiduilla SQL-kyselyillä (`pg`-kirjaston `$1`, `$2`-syntaksi) SQL-injektiohyökkäysten estämiseksi.
- **CORS & Helmets:** Express-palvelimessa käytetään `cors`- ja `helmet`-väliohjelmistoja otsikoiden (headers) ja verkkoliikenteen turvaamiseksi.
- **Ympäristömuuttujat:** Salaisuudet (API-avaimet, tietokantasalasanat, JWT Secret) pidetään poissa koodirepositoriosta ja hallitaan `.env`-tiedostojen sekä Azuren / GitHub Actionsin salaisuuksien (Secrets) kautta.

---

## 8. Suorituskykyvaatimukset ja -ratkaisut

- **Kuvien Suorituskyky (CDN):**
  - Postereiden ja median lataaminen ulkoistetaan täysin TMDB:n maailmanlaajuiselle CDN-verkolle, mikä pitää oman palvelimen kaistanleveyden minimaalisena.
- **Konttien Skaalautuvuus:**
  - Backend ja tietokanta on erotettu omiksi konteikseen, mikä mahdollistaa backend-palvelimen nopean horisontaalisen skaalauksen pilviympäristössä (Azure App Service).

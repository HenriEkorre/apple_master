# Ryhmien leffaehdotukset: tietokanta ja API

Tämä toteutus käyttää nykyistä PostgreSQL-kantaa, ryhmätyyppejä (`public` ja
`closed`) sekä aktiivisia `group_members`-jäsenyyksiä. Keskustelu ei vaadi
WebSocket-yhteyttä.

## Tietokanta

Skeema määritellään tiedostossa
[`api/apple-master-v1.sql`](../api/apple-master-v1.sql). Se sisältää
`suggestions`-taulussa TMDB-elokuvan tunnisteen; TMDB:n elokuvatietoja ei
kopioida tietokantaan.

### `suggestions`

Yksi rivi vastaa ryhmän leffaehdotusta.

| Kenttä | Tyyppi | Säännöt |
| --- | --- | --- |
| `id` | `SERIAL` | Pääavain |
| `group_id` | `INTEGER` | FK `groups(id)`, ryhmän poisto poistaa ehdotukset |
| `author_id` | `INTEGER` | FK `users(id)` |
| `tmdb_movie_id` | `INTEGER` | TMDB-elokuvan tunniste |
| `description_md` | `TEXT` | Raaka Markdown, enintään 5000 merkkiä |
| `created_at`, `updated_at` | `TIMESTAMPTZ(3)` | Luonti- ja muokkausajat |
| `deleted_at`, `deleted_by` | timestamp, käyttäjä-FK | Pehmeä poisto ja poistajan tunniste |

Listaindeksi on `(group_id, created_at DESC, id DESC)` ja sisältää vain
poistamattomat ehdotukset. Samasta elokuvasta voi tehdä useamman ehdotuksen
samaan ryhmään; yksilöllisyysrajoitetta ei ole.

### `suggestion_replies`

Vastaukset kuuluvat ehdotukseen `suggestion_id`-viiteavaimella. Vastauksissa
on tekijä, raaka `body_md`, luonti- ja muokkausajat sekä pehmeän poiston
kentät. Sivutusindeksi on `(suggestion_id, created_at, id)`, poistamattomille
riveille.

### `suggestion_interests`

Kiinnostusmerkintä on `(suggestion_id, user_id)`-yhdistelmäavain. Näin
tietokanta estää saman käyttäjän kaksoismerkinnät myös rinnakkaisissa
pyynnöissä. Määrä lasketaan kyselyssä; kiinnostusta ei tallenneta
denormalisoituna laskurina.

## Käyttöoikeudet

| Pyyntö | Julkinen ryhmä | Suljettu ryhmä |
| --- | --- | --- |
| Lukea ehdotuksia | Kaikki | Aktiiviset jäsenet |
| Luoda ehdotus/vastaus | Aktiiviset jäsenet | Aktiiviset jäsenet |
| Muokata omaa sisältöä | Aktiiviset jäsenet | Aktiiviset jäsenet |
| Poistaa omaa sisältöä | Aktiiviset jäsenet | Aktiiviset jäsenet |
| Moderoida sisältöä | Aktiiviset ylläpitäjät | Aktiiviset ylläpitäjät |
| Kiinnostusmerkintä | Aktiiviset jäsenet | Aktiiviset jäsenet |

Suljetun ryhmän sisältö palauttaa ulkopuoliselle `404`-vastauksen. Julkisen
ryhmän kirjoitusyritys ilman aktiivista jäsenyyttä palauttaa `403`-vastauksen.
Ryhmän tunnus haetaan ehdotuksesta palvelimella, eikä sitä hyväksytä
vastaus- tai kiinnostuspyynnön rungosta.

## API

Kaikki polut alkavat `/api`.

| Metodi ja polku | Kirjautuminen | Kuvaus |
| --- | --- | --- |
| `GET /groups/:groupId/suggestions` | Valinnainen | Kaikki ryhmän ehdotukset |
| `POST /groups/:groupId/suggestions` | Pakollinen | Luo ehdotuksen |
| `GET /suggestions/:suggestionId` | Valinnainen | Ehdotus ja kaikki vastaukset |
| `POST /suggestions/:suggestionId/replies` | Pakollinen | Lisää vastauksen |
| `PATCH /suggestions/:suggestionId` | Pakollinen | Tekijä muokkaa ehdotusta |
| `DELETE /suggestions/:suggestionId` | Pakollinen | Tekijä tai ylläpitäjä poistaa ehdotuksen |
| `PUT /suggestions/:suggestionId/interest` | Pakollinen | Lisää kiinnostusmerkinnän idempotentisti |
| `DELETE /suggestions/:suggestionId/interest` | Pakollinen | Poistaa oman kiinnostusmerkinnän |
| `PATCH /suggestions/:suggestionId/replies/:replyId` | Pakollinen | Vastauksen tekijä muokkaa vastausta |
| `DELETE /suggestions/:suggestionId/replies/:replyId` | Pakollinen | Vastauksen tekijä tai ylläpitäjä poistaa vastauksen |

Uuden ehdotuksen runko:

```json
{
  "tmdb_movie_id": 329865,
  "description_md": "**Miksi tämä kannattaa katsoa:** ..."
}
```

Elokuvan tunniste saadaan nykyisestä `/api/movies/search`-rajapinnasta valitun
elokuvan `id`-kentästä. Markdown-kenttien enimmäispituus on 5000 merkkiä.
Markdown tallennetaan sellaisenaan, eikä tämä API palauta renderöityä HTML:ää.
Ehdotuksia haettaessa API hakee elokuvan tiedot suoraan TMDB:stä ja liittää ne
ehdotuksen `movie`-kenttään.

Ehdotuslistauksen vastaus on taulukko. Vastaukset palautetaan samassa
järjestyksessä (uusimmat ensin):

```json
[
  {
    "id": 42,
    "group_id": 7,
    "author_id": 12,
    "tmdb_movie_id": 329865,
    "description_md": "Hieno elokuva.",
    "interest_count": 3,
    "interested_by_me": false,
    "movie": {
      "id": 329865,
      "title": "Arrival"
    }
  }
]
```

Yksittäisen ehdotuksen vastauksessa on `suggestion` (TMDB:n `movie`-tiedot
mukana) ja `replies`-taulukko (vanhimmat ensin). Sivutusta ei tässä
ensimmäisessä versiossa ole; kaikki ryhmän ehdotukset ja ketjun vastaukset
palautetaan kerralla. Poistettu sisältö ei näy tavallisissa vastauksissa.

## Markdownin renderöinti

API tallentaa ja palauttaa vain raakaa Markdownia. Käyttöliittymän tulee
renderöidä se HTML:ää sallimatta ja käyttää linkeille `http`, `https` ja
`mailto`-protokollien allowlistiä. Älä lisää raw HTML -tukea tai syötä
Markdownista tehtyä HTML:ää suoraan `dangerouslySetInnerHTML`-toimintoon.

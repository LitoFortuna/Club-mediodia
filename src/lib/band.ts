// Datos de la banda y del álbum + generadores de JSON-LD (schema.org) para SEO/GEO.
import { CONCERT, FEATURED_SHOW } from "@/lib/concert";
import type { Show } from "@/lib/types";
import { TRACKS, type Track } from "@/lib/tracks";

export const SITE_URL = "https://clubmediodia.es";

export const BAND = {
  name: "Club Mediodía",
  url: SITE_URL,
  genre: ["Indie", "Pop psicodélico"],
  foundingLocation: "Barcelona, España",
  image: `${SITE_URL}/og-default.jpg`,
  members: [
    { name: "Adriel Achaval", role: "Voz y guitarra" },
    { name: "Marco Mazzotta", role: "Batería y coros" },
    { name: "Mauri Armora Basanta", role: "Bajo y coros" },
  ],
  sameAs: [
    "https://open.spotify.com/artist/5IKy6xHkbp2hEXmawT50Hj",
    "https://www.instagram.com/club.mediodia/",
    "https://www.youtube.com/channel/UCobKsproqA8miDdGqqVNwRA",
  ],
} as const;

export const ALBUM = {
  name: "Un globo en la terraza",
  datePublished: "2026-05-01",
  image: `${SITE_URL}/og-default.jpg`,
  sameAs: [
    "https://open.spotify.com/album/6C6u8Zv8Lxhx95zv3I4guY",
    "https://music.amazon.es/albums/B0GY1YWF7B",
  ],
};

const bandNode = {
  "@type": "MusicGroup",
  "@id": `${SITE_URL}/#band`,
  name: BAND.name,
  url: BAND.url,
  genre: [...BAND.genre],
  image: BAND.image,
  foundingLocation: BAND.foundingLocation,
  member: BAND.members.map((m) => ({ "@type": "Person", name: m.name, roleName: m.role })),
  sameAs: [...BAND.sameAs],
};

export function musicGroupLd(): string {
  return JSON.stringify({ "@context": "https://schema.org", ...bandNode });
}

export function musicAlbumLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MusicAlbum",
    name: ALBUM.name,
    byArtist: bandNode,
    datePublished: ALBUM.datePublished,
    numTracks: TRACKS.length,
    image: ALBUM.image,
    sameAs: [...ALBUM.sameAs],
    track: TRACKS.map((t, i) => ({
      "@type": "MusicRecording",
      position: i + 1,
      name: t.title,
      duration: t.durationISO,
      url: `${SITE_URL}/musica/${t.slug}`,
      byArtist: { "@id": `${SITE_URL}/#band` },
    })),
  });
}

// MusicRecording + letra para la página individual de cada canción (/musica/$slug).
export function musicRecordingLd(track: Track, position: number): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MusicRecording",
    name: track.title,
    duration: track.durationISO,
    position,
    url: `${SITE_URL}/musica/${track.slug}`,
    byArtist: { "@id": `${SITE_URL}/#band` },
    inAlbum: {
      "@type": "MusicAlbum",
      name: ALBUM.name,
      url: `${SITE_URL}/musica`,
    },
    recordingOf: {
      "@type": "MusicComposition",
      name: track.title,
      lyrics: {
        "@type": "CreativeWork",
        text: track.lyrics,
      },
    },
  });
}

// Direcciones postales conocidas por nombre de sala (para el JSON-LD de /shows)
const VENUE_ADDRESSES: Record<string, { streetAddress: string; postalCode?: string }> = {
  "Hangar 05": { streetAddress: "Carrer Bassols, 5", postalCode: "08026" },
  "DioBar": { streetAddress: "Av. Marquès de l'Argentera, 27" },
  "Paral·lel 62": { streetAddress: "Av. del Paral·lel, 62", postalCode: "08001" },
};

// Offset aproximado de Europe/Madrid: CEST (+02:00) de abril a octubre, CET (+01:00) el resto.
function madridOffset(dateISO: string): string {
  const month = Number(dateISO.slice(5, 7));
  return month >= 4 && month <= 10 ? "+02:00" : "+01:00";
}

export function abs(url: string): string {
  return url.startsWith("http") ? url : `${SITE_URL}${url}`;
}

// MusicEvent para un concierto cualquiera de Firestore (usado en /shows).
export function showEventLd(show: Show): string {
  const addr = VENUE_ADDRESSES[show.venue];
  const event: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: `${BAND.name} en directo — ${show.venue}`,
    startDate: show.show_time
      ? `${show.show_date}T${show.show_time}:00${madridOffset(show.show_date)}`
      : show.show_date,
    eventStatus: show.sold_out
      ? "https://schema.org/EventSoldOut"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: show.venue,
      address: {
        "@type": "PostalAddress",
        ...(addr ? { streetAddress: addr.streetAddress, postalCode: addr.postalCode } : {}),
        addressLocality: show.city,
        addressCountry: "ES",
      },
    },
    performer: bandNode,
    organizer: { "@type": "MusicGroup", name: BAND.name, url: BAND.url },
  };
  if (show.poster_url) event.image = abs(show.poster_url);
  if (show.ticket_url) {
    event.offers = {
      "@type": "Offer",
      url: abs(show.ticket_url),
      availability: show.sold_out
        ? "https://schema.org/SoldOut"
        : "https://schema.org/InStock",
    };
  }
  return JSON.stringify(event);
}

// MusicEvent para el show destacado en /entradas (venta externa, ver FEATURED_SHOW)
export function featuredShowEventLd(): string {
  return showEventLd({
    id: "featured",
    city: FEATURED_SHOW.city,
    venue: FEATURED_SHOW.venue,
    show_date: FEATURED_SHOW.dateISO,
    show_time: FEATURED_SHOW.startTime,
    sold_out: false,
    ticket_url: FEATURED_SHOW.ticketUrl,
    poster_url: FEATURED_SHOW.posterUrl,
    created_at: "",
  });
}

export function concertEventLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: `${BAND.name} en directo — ${CONCERT.venue}`,
    startDate: `${CONCERT.dateISO}T${CONCERT.startTime}:00+02:00`,
    doorTime: `${CONCERT.dateISO}T${CONCERT.doorsTime}:00+02:00`,
    endDate: `${CONCERT.dateISO}T22:30:00+02:00`,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: `${SITE_URL}${CONCERT.posterPath}`,
    url: `${SITE_URL}/entradas`,
    description:
      `${BAND.name} presenta en directo su álbum «${ALBUM.name}». ` +
      `Entrada libre reservando en ${SITE_URL}/entradas.`,
    location: {
      "@type": "Place",
      name: CONCERT.venue,
      address: {
        "@type": "PostalAddress",
        streetAddress: "Carrer Bassols, 5",
        addressLocality: "Barcelona",
        postalCode: "08026",
        addressCountry: "ES",
      },
    },
    performer: bandNode,
    organizer: { "@type": "MusicGroup", name: BAND.name, url: BAND.url },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}/entradas`,
      category: "Entrada libre con reserva",
    },
  });
}

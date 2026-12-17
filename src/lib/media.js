/*
 * Photography and video shot in Ghana, served from the Pexels / Unsplash
 * CDNs (free licences, credited below). Images are requested at the size
 * they are shown so pages stay light; nothing is bundled into the app.
 */

function pexels(id, width) {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
}

function unsplash(id, width) {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=70`;
}

function photo({ source, id, alt, credit, place }) {
  const build = source === "pexels" ? pexels : unsplash;
  return {
    alt,
    credit,
    place,
    src: build(id, 800),
    srcSet: [480, 800, 1200].map((w) => `${build(id, w)} ${w}w`).join(", "),
  };
}

export const ghanaPhotos = {
  accraArch: photo({
    source: "pexels",
    id: 39708639,
    alt: "People walking past Independence Arch in Accra",
    credit: "Emmanuel Douglas Ofori / Pexels",
    place: "Independence Arch, Accra",
  }),
  bride: photo({
    source: "pexels",
    id: 13998211,
    alt: "Bride in a veiled hat holding her bouquet",
    credit: "Wo Nfoni Media / Pexels",
    place: "Mampong",
  }),
  kente: photo({
    source: "pexels",
    id: 13998176,
    alt: "Two guests in bright kente cloth smiling outdoors",
    credit: "Wo Nfoni Media / Pexels",
    place: "Traditional engagement",
  }),
  streetCelebration: photo({
    source: "pexels",
    id: 19482562,
    alt: "A street procession in traditional attire in Accra",
    credit: "OutFun Studios / Pexels",
    place: "Accra",
  }),
  beach: photo({
    source: "pexels",
    id: 12044802,
    alt: "Aerial view of umbrellas and seating on a beach in Accra",
    credit: "Perry Tintin / Pexels",
    place: "Beachfront, Accra",
  }),
  preWedding: photo({
    source: "pexels",
    id: 39715177,
    alt: "Couple posing for a pre-wedding shoot in Accra",
    credit: "Dacosta Shot It / Pexels",
    place: "Accra",
  }),
  bridalDetails: photo({
    source: "pexels",
    id: 41611508,
    alt: "White bridal shoes beside an engagement ring box",
    credit: "Zeal Creative Studios / Pexels",
    place: "Accra",
  }),
  dancer: photo({
    source: "unsplash",
    id: "1660675133223-c293889b9fb8",
    alt: "A dancer in traditional dress performing in Accra",
    credit: "Emmanuel Yeboah Okine / Unsplash",
    place: "Accra",
  }),
};

// 10-second, 960x540 clip (about 2.3 MB). Only loaded on wide screens.
export const ghanaVideo = {
  src: "https://videos.pexels.com/video-files/19453504/19453504-sd_960_540_30fps.mp4",
  credit: "In Old News LLC / Pexels",
  place: "Coastal highway, Accra",
};

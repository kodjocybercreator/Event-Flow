/*
 * Photography and video shot in Ghana, served from the Pexels / Unsplash
 * CDNs (free licences; sources are recorded here, not shown on the site). Images are requested at the size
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
  accraArch: photo({ source: "unsplash", id: "1695281536457-01f9a07c575b", alt: "Bride and groom embracing at their wedding", credit: "Samwel Francis / Unsplash", place: "Wedding day" }),
  bride: photo({ source: "unsplash", id: "1608009232260-9b527a5bb9bd", alt: "Couple walking out of their wedding ceremony with guests", credit: "Steward Masweneng / Unsplash", place: "White wedding" }),
  kente: photo({ source: "unsplash", id: "1661332517932-2d441bfb2994", alt: "Couple in traditional attire at their engagement", credit: "Tope A. Asokere / Unsplash", place: "Traditional engagement" }),
  streetCelebration: photo({ source: "unsplash", id: "1741969494307-55394e3e4071", alt: "Birthday party set up with balloons and a decorated table", credit: "Onkar Singh / Unsplash", place: "Birthday decor" }),
  beach: photo({ source: "unsplash", id: "1759490821541-f78bb13a752d", alt: "Outdoor wedding ceremony set up on a lawn", credit: "Kelly Cristine / Unsplash", place: "Outdoor venue" }),
  preWedding: photo({ source: "unsplash", id: "1745573674471-e057af420757", alt: "Wedding stage decorated with flowers and drapes", credit: "Zaraq Iqbal / Unsplash", place: "Stage decoration" }),
  bridalDetails: photo({ source: "unsplash", id: "1555244162-803834f70033", alt: "Catering buffet with chafing dishes of food", credit: "Saile Ilyas / Unsplash", place: "Catering" }),
  dancer: photo({ source: "unsplash", id: "1541126274323-dbac58d14741", alt: "DJ playing music at an event", credit: "Romina Veliz / Unsplash", place: "DJ and music" }),
};

// 10-second, 960x540 clip (about 2.3 MB). Only loaded on wide screens.
export const ghanaVideo = {
  src: "https://videos.pexels.com/video-files/19453504/19453504-sd_960_540_30fps.mp4",
  credit: "In Old News LLC / Pexels",
  place: "Coastal highway, Accra",
};

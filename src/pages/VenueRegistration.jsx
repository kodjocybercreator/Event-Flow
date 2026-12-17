import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon } from "../components/ui/Icon";
import { DRAFT, PUBLISHED } from "../lib/listings";
import RoomsEditor from "../components/stays/RoomsEditor";
import { PinPicker } from "../components/map/MapView";
import { validPoint } from "../lib/geo";
import {
  AMENITIES,
  EVENT_VENUE_TYPES,
  LISTING_KINDS,
  STAY_TYPES,
  newRoom,
  staySummary,
  validateRooms,
} from "../lib/stays";

const MAX_GALLERY_IMAGES = 8;

function makeId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

// Original file limit before compression.
const MAX_IMAGE_SIZE_MB = 10;

// Maximum dimensions of the compressed image.
const MAX_IMAGE_WIDTH = 1600;
const MAX_IMAGE_HEIGHT = 1200;

// JPEG quality after compression.
const IMAGE_QUALITY = 0.72;

export default function VenueRegistration() {
  const fileInputRef = useRef(null);

  let currentUser = null;

  try {
    currentUser = JSON.parse(
      localStorage.getItem("eventflowUser") || "null"
    );
  } catch {
    currentUser = null;
  }

  const [formData, setFormData] = useState({
    businessName: "",
    ownerName:
      currentUser?.firstName && currentUser?.lastName
        ? `${currentUser.firstName} ${currentUser.lastName}`
        : currentUser?.firstName || "",
    email: currentUser?.email || "",
    phone: currentUser?.phone || "",
    listingKind: "event",
    venueType: "",
    location: "",
    checkInTime: "14:00",
    checkOutTime: "11:00",
    capacity: "",
    price: "",
    description: "",
  });

  const [galleryImages, setGalleryImages] = useState([]);
  const [rooms, setRooms] = useState(() => [newRoom("double")]);
  const [amenities, setAmenities] = useState([]);
  const [pin, setPin] = useState(null);
  const isStayListing = formData.listingKind === "stay";

  const chooseKind = (kind) => {
    setFormData((previous) => ({ ...previous, listingKind: kind, venueType: "" }));
    setError("");
  };

  const toggleAmenity = (name) =>
    setAmenities((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingImages, setIsProcessingImages] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  /*
    Compresses the selected image before storing it.

    This is important because localStorage has a relatively small
    storage limit. Saving the original phone image directly as
    base64 can easily exceed that limit.
  */
  const compressImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => {
        const image = new Image();

        image.onload = () => {
          let width = image.width;
          let height = image.height;

          const widthRatio = MAX_IMAGE_WIDTH / width;
          const heightRatio = MAX_IMAGE_HEIGHT / height;

          const ratio = Math.min(
            widthRatio,
            heightRatio,
            1
          );

          width = Math.round(width * ratio);
          height = Math.round(height * ratio);

          const canvas = document.createElement("canvas");

          canvas.width = width;
          canvas.height = height;

          const context = canvas.getContext("2d");

          if (!context) {
            reject(
              new Error("Your browser could not process this image.")
            );
            return;
          }

          /*
            Draw the image on the canvas at the smaller size.
          */
          context.drawImage(
            image,
            0,
            0,
            width,
            height
          );

          /*
            Convert the resized image into a compressed JPEG.
          */
          const compressedDataUrl = canvas.toDataURL(
            "image/jpeg",
            IMAGE_QUALITY
          );

          if (!compressedDataUrl) {
            reject(
              new Error("Unable to compress image.")
            );
            return;
          }

          resolve({
            dataUrl: compressedDataUrl,
            width,
            height,
          });
        };

        image.onerror = () => {
          reject(
            new Error("Unable to process the selected image.")
          );
        };

        image.src = reader.result;
      };

      reader.onerror = () => {
        reject(
          new Error("Unable to read the selected image.")
        );
      };

      reader.readAsDataURL(file);
    });
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);

    setImageError("");
    setError("");

    if (!files.length) {
      return;
    }

    const remainingSlots =
      MAX_GALLERY_IMAGES - galleryImages.length;

    if (remainingSlots <= 0) {
      setImageError(
        `You can upload a maximum of ${MAX_GALLERY_IMAGES} venue photos.`
      );

      e.target.value = "";
      return;
    }

    const filesToProcess = files.slice(
      0,
      remainingSlots
    );

    if (files.length > remainingSlots) {
      setImageError(
        `Only ${remainingSlots} more photo${
          remainingSlots === 1 ? "" : "s"
        } can be added.`
      );
    }

    const validFiles = [];

    for (const file of filesToProcess) {
      if (!file.type.startsWith("image/")) {
        setImageError(
          "Only image files can be uploaded."
        );
        continue;
      }

      const fileSizeMb =
        file.size / (1024 * 1024);

      if (fileSizeMb > MAX_IMAGE_SIZE_MB) {
        setImageError(
          `${file.name} is larger than ${MAX_IMAGE_SIZE_MB}MB.`
        );
        continue;
      }

      validFiles.push(file);
    }

    if (!validFiles.length) {
      e.target.value = "";
      return;
    }

    setIsProcessingImages(true);

    try {
      const convertedImages = [];

      for (const file of validFiles) {
        const compressed = await compressImage(file);

        convertedImages.push({
          id: makeId("image"),

          name: file.name,

          originalType: file.type,

          originalSize: file.size,

          compressedSize: Math.round(
            (compressed.dataUrl.length * 3) / 4
          ),

          width: compressed.width,

          height: compressed.height,

          dataUrl: compressed.dataUrl,
        });
      }

      setGalleryImages((previous) => [
        ...previous,
        ...convertedImages,
      ]);
    } catch (processingError) {
      console.error(
        "Image processing error:",
        processingError
      );

      setImageError(
        "One or more images could not be processed. Please try another image."
      );
    } finally {
      setIsProcessingImages(false);
      e.target.value = "";
    }
  };

  const removeImage = (imageId) => {
    setGalleryImages((previous) =>
      previous.filter(
        (image) => image.id !== imageId
      )
    );

    setImageError("");
  };

  const setAsCoverImage = (imageId) => {
    setGalleryImages((previous) => {
      const selectedImage = previous.find(
        (image) => image.id === imageId
      );

      if (!selectedImage) {
        return previous;
      }

      const remainingImages = previous.filter(
        (image) => image.id !== imageId
      );

      return [
        selectedImage,
        ...remainingImages,
      ];
    });

    setImageError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // "Save as draft" and "Publish" are both submit buttons.
    const visibility =
      e.nativeEvent?.submitter?.value === DRAFT ? DRAFT : PUBLISHED;

    setError("");
    setImageError("");

    if (!currentUser) {
      setError(
        "Please log in before registering your venue."
      );
      return;
    }

    if (!formData.businessName.trim()) {
      setError(
        "Please enter your venue/business name."
      );
      return;
    }

    if (!formData.ownerName.trim()) {
      setError(
        "Please enter the owner's name."
      );
      return;
    }

    if (!formData.email.trim()) {
      setError(
        "Please enter an email address."
      );
      return;
    }

    if (!formData.phone.trim()) {
      setError(
        "Please enter a phone number."
      );
      return;
    }

    if (!formData.venueType) {
      setError(
        "Please select a venue type."
      );
      return;
    }

    if (!formData.location.trim()) {
      setError(
        "Please enter the venue location."
      );
      return;
    }

    let stayRooms = [];
    if (isStayListing) {
      const checked = validateRooms(rooms);
      if (checked.error) {
        setError(checked.error);
        return;
      }
      stayRooms = checked.rooms;
    }

    if (
      !isStayListing &&
      (!formData.capacity ||
      Number(formData.capacity) <= 0)
    ) {
      setError(
        "Please enter a valid venue capacity."
      );
      return;
    }

    if (
      !isStayListing &&
      (formData.price === "" ||
      Number(formData.price) < 0)
    ) {
      setError(
        "Please enter a valid starting price."
      );
      return;
    }

    if (galleryImages.length === 0) {
      setError(
        "Please upload at least one photo of your venue."
      );
      return;
    }

    let existingVenues;

    try {
      existingVenues = JSON.parse(
        localStorage.getItem(
          "eventflowVenues"
        ) || "[]"
      );
    } catch {
      existingVenues = [];
    }

    /*
      Prevent the same owner from registering
      the same venue twice.
    */
    const duplicateVenue =
      existingVenues.find(
        (venue) =>
          venue.ownerEmail?.toLowerCase() ===
            currentUser.email?.toLowerCase() &&
          venue.name?.toLowerCase() ===
            formData.businessName
              .trim()
              .toLowerCase()
      );

    if (duplicateVenue) {
      setError(
        "You have already registered this venue."
      );
      return;
    }

    setIsSubmitting(true);

    const now =
      new Date().toISOString();

    /*
      Only the compressed data URLs are saved.
    */
    const images =
      galleryImages.map(
        (image) => image.dataUrl
      );

    const newVenue = {
      id: makeId("venue"),

      ownerId: currentUser.id,

      ownerEmail:
        currentUser.email,

      ownerName:
        formData.ownerName.trim(),

      email:
        formData.email.trim(),

      phone:
        formData.phone.trim(),

      name:
        formData.businessName.trim(),

      businessName:
        formData.businessName.trim(),

      venueType:
        formData.venueType,

      listingKind: formData.listingKind,

      pin: validPoint(pin?.lat, pin?.lng),

      location:
        formData.location.trim(),

      capacity: isStayListing
        ? staySummary(stayRooms).sleeps
        : Number(formData.capacity),

      price: isStayListing
        ? staySummary(stayRooms).fromPrice
        : Number(formData.price),

      pricingType: isStayListing
        ? "Per night from"
        : "Starting from",

      ...(isStayListing
        ? {
            rooms: stayRooms,
            totalRooms: staySummary(stayRooms).totalRooms,
            amenities,
            checkInTime: formData.checkInTime,
            checkOutTime: formData.checkOutTime,
          }
        : {}),

      description:
        formData.description.trim(),

      /*
        No admin approval: the owner chooses to keep the
        venue as a private draft or publish it straight away.
      */
      status: "active",
      visibility,

      /*
        Complete venue gallery.
      */
      images,

      /*
        Keep photos for compatibility with
        other EventFlow pages.
      */
      photos: images,

      /*
        First image is the cover image.
      */
      coverImage:
        images[0] || "",

      /*
        Legacy compatibility fields.
      */
      image:
        images[0] || "",

      imageUrl:
        images[0] || "",

      photo:
        images[0] || "",

      imageCount:
        images.length,

      createdAt:
        now,

      updatedAt:
        now,
    };

    try {
      const updatedVenues = [
        ...existingVenues,
        newVenue,
      ];

      /*
        Test the final JSON size before saving.
      */
      const serializedVenues =
        JSON.stringify(updatedVenues);

      localStorage.setItem(
        "eventflowVenues",
        serializedVenues
      );

      window.dispatchEvent(
        new Event(
          "eventflow-venues-updated"
        )
      );

      window.dispatchEvent(
        new CustomEvent(
          "eventflow-venue-registered",
          {
            detail: {
              venueId: newVenue.id,
            },
          }
        )
      );

      setSubmitted(visibility);
    } catch (storageError) {
      console.error(
        "Venue registration storage error:",
        storageError
      );

      /*
        If the browser still cannot store the data,
        explain what happened without losing the form.
      */
      setError(
        "The venue could not be saved because your browser storage is full. Please remove some old test venues from EventFlow and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />

        <main className="mx-auto flex min-h-[80vh] max-w-3xl items-center justify-center px-4 py-8 sm:px-6 sm:py-16">
          <div className="w-full overflow-hidden rounded-2xl border border-line bg-raised shadow-md">
            <div className="bg-ink px-6 py-6 sm:py-10 text-center text-raised sm:px-10">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-raised/15 ring-8 ring-white/10">
                <span className="text-3xl sm:text-4xl">
                  <Icon name="check" />
                </span>
              </div>

              <p className="text-sm font-semibold text-raised/70">
                EventFlow Venues
              </p>

              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                {submitted === DRAFT ? "Draft saved" : "Venue published"}
              </h1>

              <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-raised/80 sm:text-base">
                {submitted === DRAFT
                  ? "Your venue and gallery are saved privately. Publish it from your venue dashboard when you are ready."
                  : "Your venue is now live on EventFlow and organizers can send you booking requests."}
              </p>
            </div>

            <div className="p-6 sm:p-10">
              <div className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold-dim">
                    <Icon name={submitted === DRAFT ? "lock" : "globe"} />
                  </div>

                  <div>
                    <p className="font-bold text-cream">
                      {submitted === DRAFT ? "Only you can see this draft" : "Public on Discover and Venues"}
                    </p>

                    <p className="mt-1 text-sm leading-6 text-mist">
                      {submitted === DRAFT
                        ? "Drafts do not appear in search. You can switch it to published at any time."
                        : "You can switch it back to a draft from your dashboard to hide it."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
                <p className="text-sm font-semibold text-cream">
                  Your venue gallery
                </p>

                <p className="mt-1 text-sm text-mist">
                  {galleryImages.length} photo
                  {galleryImages.length === 1
                    ? ""
                    : "s"} uploaded
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {galleryImages
                    .slice(0, 8)
                    .map((image, index) => (
                      <div
                        key={image.id}
                        className="relative aspect-square overflow-hidden rounded-xl bg-elevated"
                      >
                        <img
                          src={image.dataUrl}
                          alt={`Venue preview ${
                            index + 1
                          }`}
                          className="h-full w-full object-cover"
                        />

                        {index === 0 && (
                          <span className="absolute bottom-2 left-2 rounded-full bg-surface/80 px-2 py-1 text-xs font-semibold text-cream">
                            Cover
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link
                  to="/dashboard/venue"
                  className="rounded-xl bg-gold px-6 py-3 text-center font-semibold text-cream transition hover:bg-gold-dim"
                >
                  Go to my listings
                </Link>

                <Link
                  to="/"
                  className="rounded-xl border border-line-bright px-6 py-3 text-center font-semibold text-mist transition hover:bg-surface"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
        <div className="mb-8">
          <div className="flex flex-wrap items-center gap-2 text-sm text-mist">
            <Link
              to="/dashboard/venue"
              className="transition hover:text-gold"
            >
              My listings
            </Link>

            <span>/</span>

            <span className="font-medium text-mist">
              Register Venue
            </span>
          </div>

          <div className="mt-5 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              EventFlow Venues
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-cream sm:text-4xl">
              Register your venue
            </h1>

            <p className="mt-3 text-base leading-7 text-mist">
              Create a professional venue profile
              so event organizers can discover your
              space, review your facilities, and send
              booking requests.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose/20 bg-rose/10 px-5 py-4 text-sm font-medium text-rose">
            <span className="mt-0.5">!</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="overflow-hidden rounded-2xl border border-line bg-raised shadow-sm">
              {/* VENUE INFORMATION */}

              <section className="p-5 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold/10 text-xl">
                    <Icon name="briefcase" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-cream">
                      Venue information
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-mist">
                      Give organizers the essential
                      details about your venue.
                    </p>
                  </div>
                </div>

                <fieldset className="mt-6">
                  <legend className="mb-2 text-sm font-semibold text-mist">
                    What are you listing? *
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {Object.entries(LISTING_KINDS).map(([kind, info]) => (
                      <label
                        key={kind}
                        className={`cursor-pointer rounded-xl border p-4 transition ${
                          formData.listingKind === kind
                            ? "border-gold bg-gold/10"
                            : "border-line-bright bg-raised hover:border-gold/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="listingKind"
                          value={kind}
                          checked={formData.listingKind === kind}
                          onChange={() => chooseKind(kind)}
                          className="sr-only"
                        />
                        <span className="block font-semibold text-cream">{info.label}</span>
                        <span className="mt-1 block text-sm leading-5 text-mist">{info.hint}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label htmlFor="businessName" className="mb-2 block text-sm font-semibold text-mist">
                      {isStayListing ? "Hotel / guest house name *" : "Venue / business name *"}
                    </label>
                    <input
                      id="businessName"
                      type="text"
                      name="businessName"
                      value={formData.businessName}
                      onChange={handleChange}
                      placeholder={isStayListing ? "e.g. Palm Court Guest House" : "e.g. Royal Gardens Event Centre"}
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="venueType" className="mb-2 block text-sm font-semibold text-mist">
                      {isStayListing ? "Type of property *" : "Venue type *"}
                    </label>
                    <select
                      id="venueType"
                      name="venueType"
                      value={formData.venueType}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    >
                      <option value="">Choose one</option>
                      {(isStayListing ? STAY_TYPES : EVENT_VENUE_TYPES).map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="location" className="mb-2 block text-sm font-semibold text-mist">
                      Location *
                    </label>
                    <input
                      id="location"
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleChange}
                      placeholder="e.g. East Legon, Accra"
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <p className="mb-2 text-sm font-semibold text-mist">Exact spot on the map</p>
                    <PinPicker location={formData.location} pin={pin} onChange={setPin} />
                  </div>

                  {isStayListing ? (
                    <>
                      <div className="md:col-span-2">
                        <p className="mb-2 text-sm font-semibold text-mist">Rooms *</p>
                        <RoomsEditor rooms={rooms} onChange={setRooms} />
                      </div>

                      <div>
                        <label htmlFor="checkInTime" className="mb-2 block text-sm font-semibold text-mist">
                          Check-in from
                        </label>
                        <input id="checkInTime" type="time" name="checkInTime" value={formData.checkInTime} onChange={handleChange} className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20" />
                      </div>

                      <div>
                        <label htmlFor="checkOutTime" className="mb-2 block text-sm font-semibold text-mist">
                          Check-out by
                        </label>
                        <input id="checkOutTime" type="time" name="checkOutTime" value={formData.checkOutTime} onChange={handleChange} className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20" />
                      </div>

                      <fieldset className="md:col-span-2">
                        <legend className="mb-2 text-sm font-semibold text-mist">What guests get</legend>
                        <div className="flex flex-wrap gap-2">
                          {AMENITIES.map((name) => (
                            <label
                              key={name}
                              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition ${
                                amenities.includes(name)
                                  ? "border-gold bg-gold/10 text-cream"
                                  : "border-line-bright text-mist hover:border-gold/40"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={amenities.includes(name)}
                                onChange={() => toggleAmenity(name)}
                                className="sr-only"
                              />
                              {name}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="capacity" className="mb-2 block text-sm font-semibold text-mist">
                          Maximum guests *
                        </label>
                        <input
                          id="capacity"
                          type="number"
                          name="capacity"
                          min="1"
                          inputMode="numeric"
                          value={formData.capacity}
                          onChange={handleChange}
                          placeholder="e.g. 500"
                          className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                        />
                      </div>

                      <div>
                        <label htmlFor="price" className="mb-2 block text-sm font-semibold text-mist">
                          Starting price (GH₵) *
                        </label>
                        <input
                          id="price"
                          type="number"
                          name="price"
                          min="0"
                          inputMode="numeric"
                          value={formData.price}
                          onChange={handleChange}
                          placeholder="e.g. 5000"
                          className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                        />
                        <p className="mt-2 text-xs text-mist">
                          The final price is agreed with each organizer.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* GALLERY */}

              <section className="border-t border-line p-5 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold/10 text-xl">
                    <Icon name="image" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-cream">
                      Venue gallery
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-mist">
                      Upload clear photos of your
                      venue so organizers can see the
                      space before making an enquiry.
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={
                      handleImageUpload
                    }
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    disabled={
                      galleryImages.length >=
                        MAX_GALLERY_IMAGES ||
                      isProcessingImages
                    }
                    className="group flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line-bright bg-surface px-5 py-6 sm:py-10 text-center transition hover:border-gold/50 hover:bg-gold/10/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-raised text-2xl shadow-sm">
                      <Icon name={isProcessingImages ? "clock" : "camera"} />
                    </span>

                    <span className="mt-4 text-sm font-bold text-cream">
                      {isProcessingImages
                        ? "Optimizing photos..."
                        : galleryImages.length >=
                          MAX_GALLERY_IMAGES
                        ? "Maximum photos uploaded"
                        : "Add venue photos"}
                    </span>

                    <span className="mt-1 text-xs text-mist">
                      JPG, PNG or WEBP, Up to{" "}
                      {MAX_GALLERY_IMAGES} photos
                    </span>

                    <span className="mt-1 text-xs text-fog">
                      Photos are automatically
                      resized and compressed
                    </span>
                  </button>

                  {imageError && (
                    <div className="mt-3 rounded-xl border border-amber/20 bg-amber/10 px-4 py-3 text-sm text-amber-800">
                      {imageError}
                    </div>
                  )}

                  {galleryImages.length > 0 && (
                    <div className="mt-6">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-cream">
                            Uploaded photos
                          </p>

                          <p className="text-xs text-mist">
                            The first photo is used
                            as your venue cover.
                          </p>
                        </div>

                        <span className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-mist">
                          {
                            galleryImages.length
                          }
                          /
                          {
                            MAX_GALLERY_IMAGES
                          }
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {galleryImages.map(
                          (
                            image,
                            index
                          ) => (
                            <div
                              key={
                                image.id
                              }
                              className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-elevated"
                            >
                              <img
                                src={
                                  image.dataUrl
                                }
                                alt={`Venue photo ${
                                  index +
                                  1
                                }`}
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />

                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10 opacity-0 transition group-hover:opacity-100" />

                              {index ===
                                0 && (
                                <span className="absolute left-2 top-2 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-cream">
                                  Cover photo
                                </span>
                              )}

                              <div className="absolute bottom-2 left-2 right-2 flex gap-2 opacity-0 transition group-hover:opacity-100">
                                {index !==
                                  0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAsCoverImage(
                                        image.id
                                      )
                                    }
                                    className="flex-1 rounded-lg bg-raised/95 px-2 py-2 text-xs font-bold text-cream shadow-sm"
                                  >
                                    Set Cover
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeImage(
                                      image.id
                                    )
                                  }
                                  className="rounded-lg bg-rose px-3 py-2 text-xs font-bold text-cream shadow-sm"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm leading-6 text-cream">
                  <strong>
                    Photo tip:
                  </strong>{" "}
                  Upload photos that clearly show
                  the entrance, main event space,
                  seating area, outdoor areas,
                  parking and other facilities
                  organizers may need.
                </div>
              </section>

              {/* OWNER INFORMATION */}

              <section className="border-t border-line p-5 sm:p-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-xl">
                    <Icon name="user" />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-cream">
                      Owner / contact information
                    </h2>

                    <p className="mt-1 text-sm leading-6 text-mist">
                      These details help EventFlow
                      and organizers contact you about
                      enquiries and bookings.
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-mist">
                      Owner Name *
                    </label>

                    <input
                      type="text"
                      name="ownerName"
                      value={
                        formData.ownerName
                      }
                      onChange={handleChange}
                      placeholder="Full name"
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3.5 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-mist">
                      Email *
                    </label>

                    <input
                      type="email"
                      name="email"
                      value={
                        formData.email
                      }
                      onChange={handleChange}
                      placeholder="venue@example.com"
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3.5 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-semibold text-mist">
                      Phone Number *
                    </label>

                    <input
                      type="tel"
                      name="phone"
                      value={
                        formData.phone
                      }
                      onChange={handleChange}
                      placeholder="e.g. 024 123 4567"
                      className="w-full rounded-xl border border-line-bright bg-raised px-4 py-3.5 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                    />
                  </div>
                </div>
              </section>

              {/* DESCRIPTION */}

              <section className="border-t border-line p-5 sm:p-8">
                <label className="mb-2 block text-sm font-semibold text-mist">
                  Venue Description
                </label>

                <textarea
                  name="description"
                  value={
                    formData.description
                  }
                  onChange={handleChange}
                  rows="6"
                  placeholder="Describe your venue, facilities, parking, seating arrangements, decoration options, accessibility, catering options, and anything else organizers should know."
                  className="w-full resize-none rounded-xl border border-line-bright bg-raised px-4 py-3.5 text-sm leading-6 text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/20"
                />

                <p className="mt-2 text-xs text-mist">
                  A clear description helps organizers
                  understand what your venue offers.
                </p>
              </section>

              {/* APPROVAL */}

              <section className="border-t border-line p-5 sm:p-8">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
                      <Icon name="check" />
                    </div>

                    <div>
                      <h3 className="font-bold text-cream">
                        What happens after registration?
                      </h3>

                      <div className="mt-3 space-y-3 text-sm text-mist">
                        <div className="flex gap-3">
                          <span className="font-bold text-gold">
                            01
                          </span>

                          <span>
                            Your venue information
                            and photos are saved
                            to your EventFlow
                            profile.
                          </span>
                        </div>

                        <div className="flex gap-3">
                          <span className="font-bold text-gold">
                            02
                          </span>

                          <span>
                            Choose to save it as a
                            private draft or publish
                            it straight away. There
                            is no approval wait.
                          </span>
                        </div>

                        <div className="flex gap-3">
                          <span className="font-bold text-gold">
                            03
                          </span>

                          <span>
                            Published venues appear
                            in EventFlow venue
                            discovery. You can
                            unpublish at any time.
                          </span>
                        </div>

                        <div className="flex gap-3">
                          <span className="font-bold text-gold">
                            04
                          </span>

                          <span>
                            Organizers can view
                            your venue and send
                            booking requests based
                            on their event
                            requirements.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* BUTTONS */}

              <div className="border-t border-line bg-surface/70 p-5 sm:p-8">
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Link
                    to="/dashboard/venue"
                    className="rounded-xl border border-line-bright bg-raised px-6 py-3 text-center text-sm font-semibold text-mist transition hover:bg-surface"
                  >
                    Cancel
                  </Link>

                  <button
                    type="submit"
                    name="visibility"
                    value={DRAFT}
                    disabled={
                      isSubmitting ||
                      isProcessingImages
                    }
                    className="rounded-xl border border-line-bright bg-raised px-6 py-3 text-center text-sm font-semibold text-cream transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Save as draft
                  </button>

                  <button
                    type="submit"
                    name="visibility"
                    value={PUBLISHED}
                    disabled={
                      isSubmitting ||
                      isProcessingImages
                    }
                    className="rounded-xl bg-gold px-6 py-3 text-center text-sm font-bold text-raised shadow-sm transition hover:bg-gold-dim disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isProcessingImages
                      ? "Processing photos..."
                      : isSubmitting
                      ? "Saving venue..."
                      : "Publish venue"}
                  </button>
                </div>
              </div>
            </div>

            {/* SIDEBAR */}

            <aside className="space-y-5">
              <div className="rounded-2xl bg-ink p-6 text-raised shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-raised/15 text-xl">
                  <Icon name="sparkle" />
                </div>

                <h2 className="mt-5 text-xl font-bold">
                  Build a strong venue profile
                </h2>

                <p className="mt-2 text-sm leading-6 text-raised/80">
                  Good photos and accurate
                  information help organizers
                  understand your venue before they
                  send a booking request.
                </p>

                <div className="mt-6 space-y-3 text-sm">
                  <div className="flex gap-3">
                    <span><Icon name="check" /></span>
                    <span>
                      Use clear, recent venue photos
                    </span>
                  </div>

                  <div className="flex gap-3">
                    <span><Icon name="check" /></span>
                    <span>
                      Show different areas of the
                      venue
                    </span>
                  </div>

                  <div className="flex gap-3">
                    <span><Icon name="check" /></span>
                    <span>
                      Give an accurate maximum
                      capacity
                    </span>
                  </div>

                  <div className="flex gap-3">
                    <span><Icon name="check" /></span>
                    <span>
                      Describe important facilities
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-raised p-6 shadow-sm">
                <p className="text-xs font-bold text-fog">
                  Registration checklist
                </p>

                <div className="mt-5 space-y-4">
                  <ChecklistItem
                    done={Boolean(
                      formData.businessName.trim()
                    )}
                    label="Venue name"
                  />

                  <ChecklistItem
                    done={Boolean(
                      formData.venueType
                    )}
                    label="Venue type"
                  />

                  <ChecklistItem
                    done={Boolean(
                      formData.location.trim()
                    )}
                    label="Location"
                  />

                  <ChecklistItem
                    done={
                      isStayListing
                        ? rooms.length > 0
                        : Boolean(formData.capacity) && Number(formData.capacity) > 0
                    }
                    label={isStayListing ? "Rooms" : "Venue capacity"}
                  />

                  <ChecklistItem
                    done={
                      isStayListing
                        ? rooms.every((room) => Number(room.pricePerNight) > 0)
                        : formData.price !== ""
                    }
                    label={isStayListing ? "Nightly prices" : "Starting price"}
                  />

                  <ChecklistItem
                    done={
                      galleryImages.length > 0
                    }
                    label={`Venue photos (${galleryImages.length})`}
                  />

                  <ChecklistItem
                    done={Boolean(
                      formData.phone.trim()
                    )}
                    label="Contact information"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-raised p-6 shadow-sm">
                <p className="text-sm font-bold text-cream">
                  Need to update your venue later?
                </p>

                <p className="mt-2 text-sm leading-6 text-mist">
                  Your venue dashboard will be the
                  central place to manage your profile,
                  services, booking requests and
                  business activity.
                </p>
              </div>
            </aside>
          </div>
        </form>
      </main>
    </div>
  );
}

function ChecklistItem({ done, label }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          done
            ? "bg-emerald-100 text-emerald-700"
            : "bg-surface text-fog"
        }`}
      >
        {done ? <Icon name="check" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </div>

      <span
        className={`text-sm ${
          done
            ? "font-semibold text-cream"
            : "text-mist"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

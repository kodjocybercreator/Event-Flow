import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon } from "../components/ui/Icon";
import { DRAFT, PUBLISHED, isPublished } from "../lib/listings";

const SERVICES_PREFIX = "eventflowServices_";

const emptyForm = {
  name: "",
  category: "Photography",
  description: "",
  price: "",
  pricingType: "Starting from",
  icon: "camera",
};

const categories = [
  "Photography",
  "Videography",
  "Photography & Videography",
  "DJ & Music",
  "Decoration",
  "Catering",
  "Transportation",
  "Event Planning",
  "Makeup & Beauty",
  "Other",
];

const categoryIcons = {
  Photography: "camera",
  Videography: "video",
  "Photography & Videography": "video",
  "DJ & Music": "music",
  Decoration: "sparkle",
  Catering: "food",
  Transportation: "car",
  "Event Planning": "gift",
  "Makeup & Beauty": "brush",
  Other: "box",
};

const iconOptions = [
  { value: "camera", label: "Photography" },
  { value: "video", label: "Videography" },
  { value: "video", label: "Photography & Videography" },
  { value: "music", label: "DJ & Music" },
  { value: "music", label: "Entertainment" },
  { value: "sparkle", label: "Decoration" },
  { value: "food", label: "Catering" },
  { value: "car", label: "Transportation" },
  { value: "brush", label: "Makeup & Beauty" },
  { value: "gift", label: "Event Planning" },
  { value: "box", label: "Other" },
];

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("eventflowUser") || "null");
  } catch {
    return null;
  }
}

function getServiceKey(user) {
  if (!user?.email) return null;

  return `${SERVICES_PREFIX}${user.email.toLowerCase()}`;
}

function formatCurrency(value) {
  const amount = Number(value || 0);

  return `GH₵${amount.toLocaleString("en-GH")}`;
}

function createServiceId() {
  return `service_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export default function VendorServices() {
  const [user] = useState(() => getCurrentUser());

  const vendorKey = useMemo(() => getServiceKey(user), [user]);

  const [services, setServices] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ ...emptyForm });
  const [saveMessage, setSaveMessage] = useState("");

  /* ============================================================
     LOAD SERVICES
  ============================================================ */

  useEffect(() => {
    if (!vendorKey) {
      setServices([]);
      return;
    }

    try {
      const saved = localStorage.getItem(vendorKey);

      if (!saved) {
        setServices([]);
        return;
      }

      const parsed = JSON.parse(saved);

      setServices(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      console.error("Unable to load vendor services:", error);
      setServices([]);
    }
  }, [vendorKey]);

  /* ============================================================
     SAVE SERVICES
  ============================================================ */

  const saveServices = (updatedServices) => {
    if (!vendorKey) return false;

    try {
      localStorage.setItem(
        vendorKey,
        JSON.stringify(updatedServices)
      );

      setServices(updatedServices);

      window.dispatchEvent(
        new Event("eventflow-services-updated")
      );

      return true;
    } catch (error) {
      console.error("Unable to save vendor services:", error);

      if (
        error?.name === "QuotaExceededError" ||
        String(error?.message || "").toLowerCase().includes("quota")
      ) {
        alert(
          "Your browser storage is full. Please remove some saved data and try again."
        );
      } else {
        alert("Unable to save the service. Please try again.");
      }

      return false;
    }
  };

  /* ============================================================
     FORM RESET
  ============================================================ */

  const resetForm = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(false);
    setSaveMessage("");
  };

  /* ============================================================
     OPEN ADD FORM
  ============================================================ */

  const handleAddService = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setSaveMessage("");
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  /* ============================================================
     FORM CHANGE
  ============================================================ */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => {
      const updated = {
        ...previous,
        [name]: value,
      };

      if (name === "category" && !editingId) {
        updated.icon = categoryIcons[value] || "box";
      }

      return updated;
    });

    setSaveMessage("");
  };

  /* ============================================================
     SUBMIT
  ============================================================ */

  const handleSubmit = (event) => {
    event.preventDefault();

    // "Save as draft" and "Publish" are both submit buttons.
    const visibility =
      event.nativeEvent?.submitter?.value === DRAFT ? DRAFT : PUBLISHED;
    const doneMessage =
      visibility === DRAFT
        ? "Saved as a draft. Only you can see it."
        : "Published. Organizers can now find this service.";

    if (!user) {
      alert("Please log in as a vendor.");
      return;
    }

    if (user.accountType !== "vendor") {
      alert("Only vendor accounts can manage services.");
      return;
    }

    if (!vendorKey) {
      alert("Vendor account information is missing.");
      return;
    }

    const name = form.name.trim();
    const description = form.description.trim();
    const price = Number(form.price);

    if (!name) {
      alert("Please enter a service name.");
      return;
    }

    if (!description) {
      alert("Please enter a service description.");
      return;
    }

    if (!form.price || Number.isNaN(price) || price <= 0) {
      alert("Please enter a valid starting price.");
      return;
    }

    /* ==========================================================
       UPDATE EXISTING SERVICE
    ========================================================== */

    if (editingId !== null) {
      const updatedServices = services.map((service) => {
        if (String(service.id) !== String(editingId)) {
          return service;
        }

        return {
          ...service,

          name,
          serviceName: name,

          category: form.category,
          serviceCategory: form.category,

          description,

          price,

          // Keep compatibility with existing pages.
          pricingType: form.pricingType || "Starting from",

          icon:
            form.icon ||
            categoryIcons[form.category] ||
            "box",

          visibility,

          updatedAt: new Date().toISOString(),
        };
      });

      const saved = saveServices(updatedServices);

      if (saved) {
        setSaveMessage(doneMessage);
        resetForm();
      }

      return;
    }

    /* ==========================================================
       CREATE NEW SERVICE
    ========================================================== */

    const now = new Date().toISOString();

    const newService = {
      id: createServiceId(),

      vendorId: user.id || "",
      vendorEmail: user.email || "",
      vendorName:
        user.businessName ||
        user.companyName ||
        `${user.firstName || ""} ${user.lastName || ""}`.trim(),

      name,
      serviceName: name,

      category: form.category,
      serviceCategory: form.category,

      description,

      price,

      pricingType: form.pricingType || "Starting from",

      icon:
        form.icon ||
        categoryIcons[form.category] ||
        "box",

      available: true,

      visibility,

      createdAt: now,
      updatedAt: now,
    };

    const saved = saveServices([
      ...services,
      newService,
    ]);

    if (saved) {
      setSaveMessage(doneMessage);
      resetForm();
    }
  };

  /* ============================================================
     EDIT SERVICE
  ============================================================ */

  const handleEdit = (service) => {
    const category =
      service.category ||
      service.serviceCategory ||
      "Photography";

    setForm({
      name:
        service.name ||
        service.serviceName ||
        "",

      category,

      description:
        service.description ||
        "",

      price:
        service.price !== undefined &&
        service.price !== null
          ? String(service.price)
          : "",

      pricingType:
        service.pricingType ||
        "Starting from",

      icon:
        service.icon ||
        categoryIcons[category] ||
        "box",
    });

    setEditingId(service.id);
    setShowForm(true);
    setSaveMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  /* ============================================================
     DELETE SERVICE
  ============================================================ */

  const handleDelete = (id) => {
    const service = services.find(
      (item) => String(item.id) === String(id)
    );

    if (!service) return;

    const serviceName =
      service.name ||
      service.serviceName ||
      "this service";

    const confirmed = window.confirm(
      `Delete "${serviceName}"?\n\nThis service will be removed from your EventFlow catalogue.`
    );

    if (!confirmed) return;

    const updatedServices = services.filter(
      (item) => String(item.id) !== String(id)
    );

    saveServices(updatedServices);
  };

  /* ============================================================
     TOGGLE AVAILABILITY
  ============================================================ */

  const toggleVisibility = (id) => {
    const updatedServices = services.map((service) =>
      String(service.id) !== String(id)
        ? service
        : {
            ...service,
            visibility: isPublished(service) ? DRAFT : PUBLISHED,
            updatedAt: new Date().toISOString(),
          }
    );

    saveServices(updatedServices);
  };

  const toggleAvailability = (id) => {
    const updatedServices = services.map((service) => {
      if (String(service.id) !== String(id)) {
        return service;
      }

      const currentlyAvailable =
        service.available !== false;

      return {
        ...service,

        available: !currentlyAvailable,

        updatedAt: new Date().toISOString(),
      };
    });

    saveServices(updatedServices);
  };

  /* ============================================================
     SEARCH
  ============================================================ */

  const searchText = search.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      if (!searchText) return true;

      const name = String(
        service.name ||
          service.serviceName ||
          ""
      ).toLowerCase();

      const category = String(
        service.category ||
          service.serviceCategory ||
          ""
      ).toLowerCase();

      const description = String(
        service.description ||
          ""
      ).toLowerCase();

      return (
        name.includes(searchText) ||
        category.includes(searchText) ||
        description.includes(searchText)
      );
    });
  }, [services, searchText]);

  const publishedServices = services.filter(isPublished).length;

  const draftServices = services.length - publishedServices;

  const editingPublished = services.some(
    (service) =>
      String(service.id) === String(editingId) && isPublished(service)
  );

  /* ============================================================
     NO USER
  ============================================================ */

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f7f7fb]">
        <Navbar />

        <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-3xl items-center justify-center px-5 py-16">
          <div className="w-full rounded-[28px] border border-line bg-raised p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gold/10 text-2xl">
              <Icon name="lock" />
            </div>

            <h1 className="mt-6 text-2xl font-bold tracking-tight text-cream sm:text-3xl">
              Vendor account required
            </h1>

            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-mist">
              Sign in to your EventFlow vendor account
              to manage the services displayed on your
              business profile.
            </p>

            <Link
              to="/login"
              className="mt-7 inline-flex items-center justify-center rounded-xl bg-gold px-6 py-3 text-sm font-bold text-cream shadow-sm transition hover:bg-gold-dim"
            >
              Sign in to EventFlow
            </Link>
          </div>
        </main>
      </div>
    );
  }

  /* ============================================================
     MAIN PAGE
  ============================================================ */

  return (
    <div className="min-h-screen bg-[#f7f7fb] text-cream">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">

        {/* ======================================================
            HEADER
        ====================================================== */}

        <section className="overflow-hidden rounded-[30px] bg-paper shadow-sm">
          <div className="relative px-5 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-10">
            <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />

            <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />

            <div className="relative">
              <Link
                to="/dashboard/vendor"
                className="inline-flex items-center gap-2 text-sm font-semibold text-fog transition hover:text-cream"
              >
                <span><Icon name="arrow-left" /></span>
                Vendor Dashboard
              </Link>

              <div className="mt-8 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-gold/50/20 bg-gold/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                    <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                    Service Catalogue
                  </div>

                  <h1 className="mt-4 text-3xl font-bold tracking-tight text-cream sm:text-4xl">
                    Manage your services
                  </h1>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-fog sm:text-base">
                    Present your services clearly so event
                    organizers can understand what you offer,
                    view starting prices and send booking
                    requests.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddService}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3.5 text-sm font-bold text-cream shadow-lg shadow-charcoal/30 transition hover:bg-gold sm:w-auto"
                >
                  <span className="text-xl leading-none">
                    +
                  </span>
                  Add service
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================
            SAVE MESSAGE
        ====================================================== */}

        {saveMessage && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            {saveMessage}
          </div>
        )}

        {/* ======================================================
            SUMMARY
        ====================================================== */}

        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-line bg-raised p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-fog">
                Total services
              </p>

              <span className="hidden text-lg sm:block">
                <Icon name="box" />
              </span>
            </div>

            <p className="mt-3 text-2xl font-bold tracking-tight text-cream">
              {services.length}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-raised p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-fog">
                Published
              </p>

              <span className="hidden h-2 w-2 rounded-full bg-emerald-500 sm:block" />
            </div>

            <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-600">
              {publishedServices}
            </p>
          </div>

          <div className="col-span-2 rounded-2xl border border-line bg-raised p-4 shadow-sm sm:col-span-1 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-fog">
                Drafts
              </p>

              <span className="hidden h-2 w-2 rounded-full bg-elevated sm:block" />
            </div>

            <p className="mt-3 text-2xl font-bold tracking-tight text-mist">
              {draftServices}
            </p>
          </div>
        </section>

        {/* ======================================================
            FORM
        ====================================================== */}

        {showForm && (
          <section className="mt-6 overflow-hidden rounded-[28px] border border-line bg-raised shadow-sm">
            <div className="border-b border-line bg-surface/70 px-5 py-5 sm:px-8">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                    {editingId !== null
                      ? "Edit service"
                      : "New service"}
                  </p>

                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-cream sm:text-2xl">
                    {editingId !== null
                      ? "Update your service"
                      : "Add a service"}
                  </h2>

                  <p className="mt-1.5 max-w-2xl text-sm leading-6 text-mist">
                    Give organizers enough information to
                    understand your service before they send
                    a booking request.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetForm}
                  aria-label="Close form"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-raised text-mist transition hover:border-line-bright hover:bg-surface hover:text-cream"
                >
                  <Icon name="x" />
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="grid gap-6 p-5 sm:p-8 md:grid-cols-2"
            >
              {/* SERVICE NAME */}

              <div>
                <label
                  htmlFor="service-name"
                  className="text-sm font-bold text-cream"
                >
                  Service name
                </label>

                <input
                  id="service-name"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Wedding Photography"
                  maxLength={80}
                  className="mt-2 w-full rounded-xl border border-line bg-raised px-4 py-3.5 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                />

                <p className="mt-1.5 text-xs text-fog">
                  Choose a clear, professional name.
                </p>
              </div>

              {/* CATEGORY */}

              <div>
                <label
                  htmlFor="service-category"
                  className="text-sm font-bold text-cream"
                >
                  Category
                </label>

                <select
                  id="service-category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="mt-2 w-full rounded-xl border border-line bg-raised px-4 py-3.5 text-sm text-cream outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                >
                  {categories.map((category) => (
                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              {/* ICON */}

              <div>
                <label
                  htmlFor="service-icon"
                  className="text-sm font-bold text-cream"
                >
                  Service icon
                </label>

                <select
                  id="service-icon"
                  name="icon"
                  value={form.icon}
                  onChange={handleChange}
                  className="mt-2 w-full rounded-xl border border-line bg-raised px-4 py-3.5 text-sm text-cream outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                >
                  {iconOptions.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.value} {option.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* PRICING TYPE */}

              <div>
                <label
                  htmlFor="pricing-type"
                  className="text-sm font-bold text-cream"
                >
                  Pricing structure
                </label>

                <select
                  id="pricing-type"
                  name="pricingType"
                  value={form.pricingType}
                  onChange={handleChange}
                  className="mt-2 w-full rounded-xl border border-line bg-raised px-4 py-3.5 text-sm text-cream outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                >
                  <option value="Starting from">
                    Starting from
                  </option>

                  <option value="Per hour">
                    Per hour
                  </option>

                  <option value="Per day">
                    Per day
                  </option>

                  <option value="Custom quote">
                    Custom quote
                  </option>
                </select>

                <p className="mt-1.5 text-xs text-fog">
                  Final pricing is agreed through the EventFlow
                  quotation process.
                </p>
              </div>

              {/* PRICE */}

              <div>
                <label
                  htmlFor="service-price"
                  className="text-sm font-bold text-cream"
                >
                  Starting price
                </label>

                <div className="relative mt-2">
                  <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-semibold text-fog">
                    GH₵
                  </span>

                  <input
                    id="service-price"
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    min="1"
                    step="1"
                    placeholder="1,500"
                    className="w-full rounded-xl border border-line bg-raised py-3.5 pl-14 pr-4 text-sm text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                  />
                </div>

                <p className="mt-1.5 text-xs text-fog">
                  Displayed to organizers as a starting price,
                  not the final booking amount.
                </p>
              </div>

              {/* DESCRIPTION */}

              <div className="md:col-span-2">
                <label
                  htmlFor="service-description"
                  className="text-sm font-bold text-cream"
                >
                  Service description
                </label>

                <textarea
                  id="service-description"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows={5}
                  maxLength={800}
                  placeholder="Explain what is included, coverage, deliverables, turnaround time, equipment, or any important requirements..."
                  className="mt-2 w-full resize-none rounded-xl border border-line bg-raised px-4 py-3.5 text-sm leading-6 text-cream outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/200/10"
                />

                <div className="mt-1.5 flex justify-between gap-4">
                  <p className="text-xs text-fog">
                    Keep your description specific and easy
                    to understand.
                  </p>

                  <span className="shrink-0 text-xs text-fog">
                    {form.description.length}/800
                  </span>
                </div>
              </div>

              {/* ACTIONS */}

              <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row md:col-span-2">
                <button
                  type="submit"
                  name="visibility"
                  value={PUBLISHED}
                  className="inline-flex items-center justify-center rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-raised shadow-sm transition hover:bg-gold-dim"
                >
                  {editingId === null
                    ? "Publish service"
                    : editingPublished
                      ? "Save changes"
                      : "Save and publish"}
                </button>

                <button
                  type="submit"
                  name="visibility"
                  value={DRAFT}
                  className="inline-flex items-center justify-center rounded-xl border border-line-bright bg-raised px-6 py-3.5 text-sm font-bold text-cream transition hover:bg-surface"
                >
                  {editingPublished ? "Unpublish and save as draft" : "Save as draft"}
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center justify-center rounded-xl border border-line bg-raised px-6 py-3.5 text-sm font-bold text-mist transition hover:bg-surface"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ======================================================
            CATALOGUE HEADER
        ====================================================== */}

        <section className="mt-9">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                Your catalogue
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-tight text-cream">
                Services
              </h2>

              <p className="mt-1 text-sm text-mist">
                These are the services organizers can view
                on your EventFlow profile.
              </p>
            </div>

            <div className="relative w-full lg:w-80">
              <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-fog">
                <Icon name="search" />
              </span>

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search services..."
                className="w-full rounded-xl border border-line bg-raised py-3.5 pl-11 pr-4 text-sm outline-none transition placeholder:text-fog focus:border-gold focus:ring-4 focus:ring-gold/200/10"
              />
            </div>
          </div>
        </section>

        {/* ======================================================
            SERVICES
        ====================================================== */}

        <section className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredServices.map((service) => {
            const serviceName =
              service.name ||
              service.serviceName ||
              "Unnamed service";

            const category =
              service.category ||
              service.serviceCategory ||
              "Other";

            const isAvailable =
              service.available !== false;

            const published = isPublished(service);

            const pricingType =
              service.pricingType ||
              "Starting from";

            return (
              <article
                key={service.id}
                className="group flex flex-col overflow-hidden rounded-[26px] border border-line bg-raised shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-gold/20 hover:shadow-lg hover:shadow-gray-200/50"
              >
                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/10 text-2xl ring-1 ring-indigo-100">
                      <Icon name={service.icon || "box"} />
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                        isAvailable
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-surface text-mist"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isAvailable
                            ? "bg-emerald-500"
                            : "bg-elevated"
                        }`}
                      />

                      {isAvailable
                        ? "Available"
                        : "Unavailable"}
                    </span>
                  </div>

                  <div className="mt-6 flex items-center gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold-dim">
                      {category}
                    </p>

                    {!published && (
                      <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-mist ring-1 ring-line">
                        Draft
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1.5 text-xl font-bold tracking-tight text-cream">
                    {serviceName}
                  </h3>

                  <p className="mt-3 min-h-[72px] text-sm leading-6 text-mist">
                    {service.description ||
                      "No description provided."}
                  </p>

                  <div className="mt-5 rounded-2xl border border-line bg-surface p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-fog">
                        {pricingType}
                      </p>

                      <span className="text-[10px] font-semibold text-fog">
                        Organizer pricing
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline gap-2">
                      <p className="text-xl font-bold tracking-tight text-cream">
                        {formatCurrency(service.price)}
                      </p>

                      {pricingType === "Per hour" && (
                        <span className="text-xs text-fog">
                          / hour
                        </span>
                      )}

                      {pricingType === "Per day" && (
                        <span className="text-xs text-fog">
                          / day
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs leading-5 text-fog">
                      Final price is confirmed through a
                      quotation after the event requirements
                      are reviewed.
                    </p>
                  </div>
                </div>

                {/* CARD ACTIONS */}

                <div className="mt-auto border-t border-line bg-surface/60 p-4 sm:p-5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleEdit(service)
                      }
                      className="rounded-xl border border-line bg-raised py-2.5 text-xs font-bold text-mist transition hover:border-line-bright hover:bg-surface"
                    >
                      Edit service
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleDelete(service.id)
                      }
                      className="rounded-xl border border-line bg-raised py-2.5 text-xs font-bold text-mist transition hover:border-rose/20 hover:bg-rose/10 hover:text-rose"
                    >
                      Delete
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        toggleVisibility(service.id)
                      }
                      className={`rounded-xl py-2.5 text-xs font-bold transition ${
                        published
                          ? "border border-line bg-raised text-mist hover:bg-surface"
                          : "bg-gold text-raised hover:bg-gold-dim"
                      }`}
                    >
                      {published ? "Move to drafts" : "Publish"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        toggleAvailability(service.id)
                      }
                      className={`rounded-xl py-2.5 text-xs font-bold transition ${
                        isAvailable
                          ? "border border-line bg-raised text-mist hover:bg-surface"
                          : "bg-emerald-600 text-raised hover:bg-emerald-700"
                      }`}
                    >
                      {isAvailable
                        ? "Mark unavailable"
                        : "Make available"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}

          {/* ====================================================
              EMPTY STATE
          ==================================================== */}

          {filteredServices.length === 0 && (
            <div className="rounded-[26px] border border-dashed border-line-bright bg-raised px-6 py-14 text-center md:col-span-2 xl:col-span-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-surface text-2xl">
                <Icon name={services.length === 0 ? "box" : "search"} />
              </div>

              <h3 className="mt-5 text-lg font-bold text-cream">
                {services.length === 0
                  ? "No services added yet"
                  : "No matching services"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mist">
                {services.length === 0
                  ? "Start building your EventFlow catalogue by adding the services your business provides."
                  : "Try another search term or clear your search to see your services."}
              </p>

              {services.length === 0 && (
                <button
                  type="button"
                  onClick={handleAddService}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-bold text-cream shadow-sm transition hover:bg-gold-dim"
                >
                  <span className="text-lg leading-none">
                    +
                  </span>

                  Add your first service
                </button>
              )}
            </div>
          )}
        </section>

        {/* ======================================================
            BUSINESS INFORMATION
        ====================================================== */}

        <section className="mt-8 overflow-hidden rounded-[26px] border border-gold/20 bg-gold/10">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-7">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-raised text-xl shadow-sm">
              <Icon name="sparkle" />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                EventFlow pricing
              </p>

              <h2 className="mt-1 text-base font-bold text-cream">
                Keep your starting prices realistic
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-mist">
                Your listed price gives organizers an idea
                of your pricing. It is not the final booking
                price. After an organizer sends a request,
                you can review the event requirements and
                issue a quotation. The final amount is agreed
                between you and the organizer through the
                EventFlow booking process.
              </p>
            </div>
          </div>
        </section>

        {/* ======================================================
            FOOTER
        ====================================================== */}

        <div className="py-8 text-center">
          <Link
            to="/dashboard/vendor"
            className="inline-flex items-center gap-2 text-sm font-bold text-gold transition hover:text-gold-dim"
          >
            <span><Icon name="arrow-left" /></span>
            Return to Vendor Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}

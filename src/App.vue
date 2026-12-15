<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { api, auth, errorMessage, money } from "./api";
import AccountForm from "./AccountForm.vue";
import DashboardOverview from "./DashboardOverview.vue";
import MyAppointments from "./MyAppointments.vue";
import "./browse.css";
import CustomerTopbar from "./CustomerTopbar.vue";
import SidebarIcon from './SidebarIcon.vue';
const theme = ref("light");

try {
  if (localStorage.getItem("customer-theme") === "dark") theme.value = "dark";
} catch {
  // Keep the default when browser storage is unavailable.
}

watch(
  theme,
  (value) => {
    document.documentElement.dataset.customerTheme = value;

    try {
      localStorage.setItem("customer-theme", value);
    } catch {
      // The current theme still works for this page.
    }
  },
  { immediate: true },
);

function toggleTheme() {
  theme.value = theme.value === "dark" ? "light" : "dark";
}
const token = ref(sessionStorage.getItem("customer-token") ?? "");
const user = ref(null);
const view = ref("login");
const restoring = ref(Boolean(token.value));
const directory = ref([]);
const choosingShop = ref(false);
const search = ref("");
const directoryPage = ref(1);
const directoryNext = ref(false);
const customerNotice = ref("");
const base = "/booking/shops";
const weekdays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const slug = ref("");
const title = computed(
  () =>
    ({
      overview: "Overview",
      directory: choosingShop.value ? "Choose a shop" : "Browse shops",
      appointments: "My appointments",
      shop: "Book a visit",
    })[view.value],
);

const catalog = ref(null);
const serviceId = ref("");
const barberId = ref("");
const chairId = ref("");
const date = ref("");
const result = ref(null);
const selected = ref(null);
const busy = ref(false);
const error = ref("");
let request;

const shopPath = computed(
  () => base + "/" + encodeURIComponent(catalog.value.shop.slug),
);
const service = computed(() =>
  catalog.value?.services.find((item) => item.id === serviceId.value),
);
const canSearch = computed(
  () =>
    catalog.value?.services.length &&
    catalog.value.chairs.length &&
    catalog.value.barbers.length,
);

watch([serviceId, barberId, chairId, date], () => {
  result.value = null;
  selected.value = null;
  error.value = "";
});

function setPath(path, replace = false) {
  if (window.location.pathname + window.location.search !== path) {
    if (replace) window.history.replaceState(null, "", path);
    else window.history.pushState(null, "", path);

    window.scrollTo(0, 0);
  }
}

function overview() {
  request?.abort();
  busy.value = false;
  error.value = "";
  view.value = "overview";
  setPath("/");
}

async function loadShop() {
  const requested = slug.value.trim().toLowerCase();

  if (!/^[a-z0-9-]+$/.test(requested)) {
    error.value = "Enter the shop slug from the shop’s booking link.";
    return;
  }

  request?.abort();
  const controller = (request = new AbortController());
  busy.value = true;
  error.value = "";
  view.value = "shop";
  catalog.value = null;
  result.value = null;
  selected.value = null;

  try {
    const { data } = await api.get(base + "/" + encodeURIComponent(requested), {
      signal: controller.signal,
    });

    if (controller.signal.aborted) return;
    if (!data.data?.shop) throw new Error("Laravel did not return a shop.");

    catalog.value = data.data;
    date.value = catalog.value.first_date;
    serviceId.value = catalog.value.services[0]?.id ?? "";
    barberId.value = "";
    chairId.value = "";
    setPath("/shops/" + catalog.value.shop.slug);
  } catch (failure) {
    if (!controller.signal.aborted) {
      error.value =
        failure.response?.status === 404
          ? "This shop is unavailable. Check the booking link."
          : errorMessage(failure);
    }
  } finally {
    if (!controller.signal.aborted) busy.value = false;
  }
}

async function findTimes() {
  request?.abort();
  const controller = (request = new AbortController());
  busy.value = true;
  error.value = "";
  result.value = null;
  selected.value = null;

  try {
    const { data } = await api.get(shopPath.value + "/availability", {
      signal: controller.signal,
      params: {
        date: date.value,
        service_id: serviceId.value,
        barber_id: barberId.value || undefined,
        chair_id: chairId.value || undefined,
      },
    });

    if (!controller.signal.aborted) result.value = data.data;
  } catch (failure) {
    if (!controller.signal.aborted) error.value = errorMessage(failure);
  } finally {
    if (!controller.signal.aborted) busy.value = false;
  }
}

function time(value) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: catalog.value.timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function names(key, ids) {
  return catalog.value[key]
    .filter((item) => ids.includes(item.id))
    .map((item) => item.name)
    .join(", ");
}

function switchShop() {
  request?.abort();
  busy.value = false;
  view.value = "shop";
  catalog.value = null;
  error.value = "";
  result.value = null;
  selected.value = null;
  setPath("/shops");
}

async function browse(next = 1, forBooking = false) {
  if (busy.value) return;

  request?.abort();
  const controller = (request = new AbortController());
  view.value = "directory";
  choosingShop.value = forBooking;
  error.value = "";
  busy.value = true;
  setPath(forBooking ? "/book" : "/browse");

  try {
    const { data } = await api.get(base, {
      params: { page: next, search: search.value || undefined },
      signal: controller.signal,
    });

    if (controller.signal.aborted) return;

    directory.value = data.data;
    directoryPage.value = next;
    directoryNext.value = Boolean(data.next_page_url);
  } catch (failure) {
    if (!controller.signal.aborted) error.value = errorMessage(failure);
  } finally {
    if (!controller.signal.aborted) busy.value = false;
  }
}

function startBooking() {
  search.value = "";
  browse(1, true);
}

function openShop(shopSlug) {
  slug.value = shopSlug;
  loadShop();
}

function returnPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  const allowedPaths = ["/", "/browse", "/book", "/shops", "/appointments"];

  return allowedPaths.includes(next) || /^\/shops\/[a-z0-9-]+$/.test(next ?? "")
    ? next
    : "/";
}

function finishLogin(path) {
  setPath(path, true);

  if (catalog.value && path === "/shops/" + catalog.value.shop.slug) {
    view.value = "shop";
    return;
  }

  openCurrentPage();
}

function setSession(session) {
  token.value = session.token;
  user.value = session.user;
  sessionStorage.setItem("customer-token", token.value);
  finishLogin(returnPath());
}

function clearSession() {
  token.value = "";
  user.value = null;
  sessionStorage.removeItem("customer-token");

  if (view.value === "appointments") signIn("appointments", true);
}

function signIn(next = "overview", replace = false) {
  const redirects = { overview: "/", appointments: "/appointments" };
  const path = redirects[next] ?? window.location.pathname;

  request?.abort();
  busy.value = false;
  error.value = "";
  view.value = "login";
  setPath("/login?next=" + encodeURIComponent(path), replace);
}

function continueAsGuest() {
  sessionStorage.setItem("customer-guest", "1");
  const next = returnPath();
  finishLogin(next === "/" || next === "/appointments" ? "/browse" : next);
}

async function signOut() {
  try {
    await api.post("/customer/logout", {}, auth(token.value));
  } catch (failure) {
    if (failure.response?.status !== 401) {
      error.value = errorMessage(failure);
      return;
    }
  }

  clearSession();
  customerNotice.value = "";
  sessionStorage.removeItem("customer-guest");
  signIn("overview", true);
}

function appointments() {
  if (restoring.value) return;
  if (!user.value) return signIn("appointments");

  error.value = "";
  view.value = "appointments";
  setPath("/appointments");
}

async function reserve() {
  if (!user.value) return signIn("shop");
  if (!selected.value || busy.value) return;

  busy.value = true;
  error.value = "";

  try {
    await api.post(
      "/customer/shops/" +
        encodeURIComponent(catalog.value.shop.slug) +
        "/appointments",
      {
        service_id: serviceId.value,
        starts_at: selected.value.starts_at,
        barber_id: barberId.value || null,
        chair_id: chairId.value || null,
      },
      auth(token.value),
    );

    selected.value = null;
    result.value = null;
    customerNotice.value =
      "Time reserved. Follow the payment instructions below and upload your proof before the deadline.";
    appointments();
  } catch (failure) {
    if (failure.response?.status === 401) {
      clearSession();
      signIn("shop");
    } else {
      error.value = errorMessage(failure);
    }
  } finally {
    busy.value = false;
  }
}

function openCurrentPage() {
  request?.abort();
  busy.value = false;
  const path = window.location.pathname;
  const shopSlug = /^\/shops\/([a-z0-9-]+)\/?$/.exec(path)?.[1];

  if (path === "/login") {
    if (user.value) finishLogin(returnPath());
    else view.value = "login";
  } else if (shopSlug) {
    if (catalog.value?.shop.slug === shopSlug) view.value = "shop";
    else openShop(shopSlug);
  } else if (path === "/book") startBooking();
  else if (path === "/browse") browse();
  else if (path === "/shops") switchShop();
  else if (path === "/appointments") {
    if (user.value) appointments();
    else signIn("appointments", true);
  } else if (user.value || sessionStorage.getItem("customer-guest") === "1")
    overview();
  else signIn("overview", true);
}

onMounted(async () => {
  if (token.value) {
    try {
      const { data } = await api.get("/customer/user", auth(token.value));
      user.value = data.user;
    } catch {
      clearSession();
    } finally {
      restoring.value = false;
    }
  }

  window.addEventListener("popstate", openCurrentPage);
  openCurrentPage();
});

onUnmounted(() => {
  window.removeEventListener("popstate", openCurrentPage);
  request?.abort();
});
</script>

<template>
  <AccountForm
    v-if="view === 'login' && !restoring"
    @session="setSession"
    @guest="continueAsGuest"
  />

  <div v-else class="dashboard">
    <aside class="sidebar">
      <a href="/" class="brand" @click.prevent="overview">
        <span class="brand-mark" aria-hidden="true">✂</span>
        Barber Booking
      </a>

   <nav class="dashboard-nav" aria-label="Customer navigation">
    <a href="/" :aria-current="view === 'overview' ? 'page' : undefined" @click.prevent="overview">
        <SidebarIcon name="overview" /> Overview
    </a>

    <a
        href="/browse"
        :aria-current="view === 'directory' || view === 'shop' ? 'page' : undefined"
        @click.prevent="browse()"
    >
        <SidebarIcon name="shops" /> Browse shops
    </a>

    <a
        href="/appointments"
        :aria-current="view === 'appointments' ? 'page' : undefined"
        @click.prevent="appointments"
    >
        <SidebarIcon name="appointments" /> My appointments
    </a>
</nav>
    </aside>

    <div class="dashboard-body">
      <CustomerTopbar
        :title="title"
        :user="user"
        :dark="theme === 'dark'"
        :busy="busy"
        :restoring="restoring"
        @toggle-theme="toggleTheme"
        @sign-in="signIn(view)"
        @sign-out="signOut"
      />

      <main class="wrap" :aria-busy="busy || restoring">
        <p v-if="restoring" class="panel" role="status">
          Loading your account…
        </p>

        <template v-else-if="view === 'overview'">
          <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
          <DashboardOverview
            :key="token || 'guest'"
            :token="token"
            :user="user"
            @browse="browse()"
            @appointments="appointments"
            @sign-in="signIn('overview')"
            @expired="clearSession"
          />
        </template>

        <template v-else-if="view === 'appointments' && user">
          <p v-if="customerNotice" class="feedback success" role="status">
            {{ customerNotice }}
          </p>
          <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
          <MyAppointments
            :token="token"
            @expired="clearSession"
            @shop="openShop"
            @book="startBooking"
          />
        </template>

        <section v-else-if="view === 'directory'" class="stack">
          <div class="shop">
            <div>
              <h1>
                {{ choosingShop ? "Choose a shop" : "Find a barbershop" }}
              </h1>
              <p>
                {{
                  choosingShop
                    ? "Select a shop to choose your service and appointment time."
                    : "Browse shops and see the times they have available."
                }}
              </p>
            </div>
          </div>

          <form
            class="panel actions directory-search"
            @submit.prevent="browse(1, choosingShop)"
          >
            <label>
              Shop name
              <input
                v-model.trim="search"
                type="search"
                maxlength="100"
                placeholder="Search by name"
              />
            </label>
            <button class="primary" :disabled="busy">
              {{ busy ? "Loading…" : "Search" }}
            </button>
            <button :disabled="busy" type="button" @click="switchShop">
              Enter shop slug
            </button>
          </form>

          <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
          <p v-if="!directory.length && !busy && !error" class="panel">
            No listed shops match. You can still open a shop from its booking
            link.
          </p>

          <div class="shop-grid">
            <article
              v-for="shop in directory"
              :key="shop.slug"
              class="panel shop-card"
            >
              <h2>{{ shop.name }}</h2>
              <p>
                {{ shop.barber_count }}
                {{ shop.barber_count === 1 ? "barber" : "barbers" }}
              </p>

              <h3 class="shop-section-title">Services</h3>
              <ul v-if="shop.services?.length" class="service-list">
                <li v-for="(item, index) in shop.services" :key="index">
                  <span
                    >{{ item.name }}
                    <small>· {{ item.minutes }} min</small></span
                  >
                  <strong>{{ money.format(item.price) }}</strong>
                </li>
              </ul>
              <p v-else>No services listed yet.</p>

              <details v-if="shop.opening_hours" class="shop-hours">
                <summary>Opening hours</summary>
                <p v-if="shop.timezone">{{ shop.timezone }}</p>
                <dl>
                  <div v-for="day in weekdays" :key="day">
                    <dt>{{ day }}</dt>
                    <dd v-if="shop.opening_hours[day]">
                      {{ shop.opening_hours[day].opens_at }}–{{
                        shop.opening_hours[day].closes_at
                      }}
                    </dd>
                    <dd v-else>Closed</dd>
                  </div>
                </dl>
              </details>
              <p v-else>Opening hours are pending.</p>

              <div class="shop-card-footer">
                <a
                  :href="'/shops/' + shop.slug"
                  @click.prevent="openShop(shop.slug)"
                >
                  {{ choosingShop ? "Select shop" : "View services and times" }}
                </a>
                <small v-if="!shop.booking_enabled"
                  >Online booking setup in progress</small
                >
              </div>
            </article>
          </div>

          <div v-if="directoryPage > 1 || directoryNext" class="actions">
            <button
              :disabled="busy || directoryPage === 1"
              @click="browse(directoryPage - 1, choosingShop)"
            >
              Previous
            </button>
            <button
              :disabled="busy || !directoryNext"
              @click="browse(directoryPage + 1, choosingShop)"
            >
              Next
            </button>
          </div>
        </section>

        <form
          v-else-if="!catalog"
          class="panel lookup"
          @submit.prevent="loadShop"
        >
          <h1>Find your shop</h1>
          <p>Open your shop’s booking link or enter its slug here.</p>
          <label>
            Shop slug
            <input
              v-model.trim="slug"
              placeholder="somali-barber"
              required
              :disabled="busy"
            />
          </label>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button class="primary" :disabled="busy">
            {{ busy ? "Opening…" : "Open shop" }}
          </button>
        </form>

        <template v-else>
          <div class="shop">
            <div>
              <h1>{{ catalog.shop.name }}</h1>
              <p>Available appointments · {{ catalog.timezone }}</p>
            </div>
            <button
              class="secondary"
              type="button"
              :disabled="busy"
              @click="switchShop"
            >
              Change shop
            </button>
          </div>

          <form class="panel" @submit.prevent="findTimes">
            <h2>Find a time</h2>
            <p v-if="!catalog.booking_enabled" role="status">
              You can check times. This shop still needs to set up payment
              instructions before you can reserve.
            </p>
            <p v-if="!canSearch">
              This shop needs at least one service, barber, and active chair
              before it can show booking times.
            </p>

            <fieldset v-else :disabled="busy">
              <label>
                Service
                <select v-model="serviceId" required>
                  <option
                    v-for="item in catalog.services"
                    :key="item.id"
                    :value="item.id"
                  >
                    {{ item.name }} · {{ item.minutes }} min ·
                    {{ money.format(item.price) }}
                  </option>
                </select>
              </label>

              <label>
                Date
                <input
                  v-model="date"
                  type="date"
                  :min="catalog.first_date"
                  :max="catalog.last_date"
                  required
                />
              </label>

              <label>
                Barber
                <select v-model="barberId">
                  <option value="">Any available barber</option>
                  <option
                    v-for="item in catalog.barbers"
                    :key="item.id"
                    :value="item.id"
                  >
                    {{ item.name }}
                  </option>
                </select>
              </label>

              <label>
                Chair
                <select v-model="chairId">
                  <option value="">Any available chair</option>
                  <option
                    v-for="item in catalog.chairs"
                    :key="item.id"
                    :value="item.id"
                  >
                    {{ item.name }}
                  </option>
                </select>
              </label>

              <button class="primary">
                {{ busy ? "Checking…" : "Show available times" }}
              </button>
            </fieldset>
          </form>

          <p v-if="error" class="feedback error" role="alert">{{ error }}</p>

          <section v-if="result" class="panel" aria-labelledby="times">
            <h2 id="times">Available times</h2>
            <p v-if="!result.slots.length" role="status">
              No times match. Choose another date, barber, or chair.
            </p>

            <template v-else>
              <p role="status">
                {{ result.slots.length }}
                {{ result.slots.length === 1 ? "time" : "times" }} available
              </p>

              <div class="slots">
                <button
                  v-for="slot in result.slots"
                  :key="slot.starts_at"
                  type="button"
                  class="secondary slot"
                  :aria-pressed="selected?.starts_at === slot.starts_at"
                  @click="selected = slot"
                >
                  {{ time(slot.starts_at) }}
                </button>
              </div>

              <section v-if="selected" class="summary" aria-live="polite">
                <h3>
                  {{ service.name }} · {{ time(selected.starts_at) }}–{{
                    time(selected.ends_at)
                  }}
                </h3>
                <p>
                  {{ money.format(service.price) }} · {{ service.minutes }} min
                </p>
                <p>Barbers: {{ names("barbers", selected.barber_ids) }}</p>
                <p>Chairs: {{ names("chairs", selected.chair_ids) }}</p>

                <div v-if="catalog.booking_enabled" class="actions">
                  <button
                    class="primary"
                    type="button"
                    :disabled="busy"
                    @click="reserve"
                  >
                    {{
                      busy
                        ? "Reserving…"
                        : user
                          ? "Reserve this time"
                          : "Sign in to reserve"
                    }}
                  </button>
                </div>
              </section>
            </template>
          </section>
        </template>
      </main>
    </div>
  </div>
</template>

<style>
:root {
  color: #182c23;
  background: #f3f6f2;
  font:
    16px/1.5 system-ui,
    sans-serif;
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
}
.wrap {
  max-width: 69rem;
  width: calc(100% - clamp(2rem, 7vw, 6rem));
  margin-inline: auto;
}
main {
  padding-block: clamp(1.25rem, 4vw, 2.8rem);
}
h1,
h2,
h3,
p {
  margin: 0;
}
h1 {
  font-size: clamp(1.8rem, 5vw, 2.7rem);
  line-height: 1.15;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
}
h2 {
  font-size: 1.25rem;
  margin-bottom: 0.6rem;
}
p {
  color: #445c50;
  margin-block: 0.4rem;
}
.shop {
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
}
.panel {
  padding: clamp(1rem, 4vw, 1.8rem);
  margin-top: 1rem;
  border-radius: 1rem;
  background: white;
  border: 1px solid #d8e2db;
}
.lookup {
  max-width: 32rem;
  margin-inline: auto;
  display: grid;
  gap: 0.8rem;
}
fieldset {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  padding: 0;
  margin: 0;
  border: 0;
  min-width: 0;
}
label {
  display: grid;
  gap: 0.3rem;
  font-weight: 600;
  font-size: 0.9rem;
  min-width: 0;
}
input,
select,
button {
  font: inherit;
  padding: 0.65rem 0.85rem;
  border-radius: 0.55rem;
  border: 1px solid #b8cbc0;
  min-width: 0;
}
input,
select {
  width: 100%;
  color: inherit;
  background: white;
}
button {
  justify-self: start;
  cursor: pointer;
  font-weight: 650;
}
button:disabled {
  cursor: wait;
  opacity: 0.65;
}
.primary {
  background: #185a40;
  color: white;
  border-color: #185a40;
}
.secondary {
  background: white;
  color: #185a40;
}
.slots {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.slot[aria-pressed="true"] {
  background: #185a40;
  color: white;
}
.summary {
  margin-top: 1rem;
  border-radius: 0.65rem;
  background: #eaf4ed;
  padding: 1rem;
}
.error {
  color: #a12630;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0.6rem;
}
.stack {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}
.account {
  max-width: 34rem;
}
.mb {
  margin-bottom: 1rem;
}
.page-head {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.appointment {
  margin: 0;
  display: grid;
  gap: 0.8rem;
}
.details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
  gap: 0.7rem;
  margin: 0;
}
.details dt {
  font-size: 0.85rem;
  color: #445c50;
}
.details dd {
  margin: 0;
  font-weight: 600;
}
.chip {
  background: #e7f1ea;
  border-radius: 1rem;
  padding: 0.25rem 0.7rem;
  text-transform: capitalize;
}
.text-button {
  padding: 0;
  background: transparent;
  border: 0;
  color: #185a40;
  text-decoration: underline;
}
.instructions,
.feedback,
.form-card {
  background: #eaf4ed;
  padding: 0.8rem;
  border-radius: 0.55rem;
}
.instructions p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.feedback.error {
  background: #fff0f1;
  color: #a12630;
}
.feedback.success {
  color: #174a35;
}
.shop-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 0.8rem;
}
.shop-grid .panel {
  margin: 0;
}
.shop-card {
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.shop-section-title {
  font-size: 0.9rem;
  margin-top: 0.45rem;
}
.service-list {
  list-style: none;
  margin: 0 0 0.5rem;
  padding: 0;
}
.service-list li {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  border-bottom: 1px solid #e7eee8;
  padding-block: 0.45rem;
}
.service-list small,
.shop-card-footer small {
  color: #445c50;
}
.shop-hours {
  border-top: 1px solid #e7eee8;
  padding-top: 0.5rem;
}
.shop-hours summary {
  cursor: pointer;
  color: #185a40;
}
.shop-hours dl {
  margin: 0.5rem 0;
  font-size: 0.88rem;
}
.shop-hours dl div {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding-block: 0.18rem;
}
.shop-hours dt {
  text-transform: capitalize;
}
.shop-hours dd {
  margin: 0;
}
.shop-card-footer {
  display: grid;
  gap: 0.15rem;
  margin-top: auto;
  padding-top: 0.7rem;
}
.shop-card a {
  color: #185a40;
}
.directory-search label {
  flex: 1 1 15rem;
}
.dashboard {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  min-height: 100dvh;
}
.sidebar {
  background: #102f24;
  color: #e0efe5;
  padding: 1.25rem 1rem;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.3rem 0.35rem;
  color: white;
  text-decoration: none;
  font-weight: 750;
}
.brand-mark {
  display: grid;
  place-items: center;
  width: 2.35rem;
  height: 2.35rem;
  border-radius: 0.7rem;
  background: #c9efd6;
  color: #153b2c;
  font-size: 1.18rem;
}
.dashboard-nav {
  display: grid;
  gap: 0.3rem;
  margin-top: 1.8rem;
}
.dashboard-nav a {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.65rem;
  border-radius: 0.6rem;
  color: inherit;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 650;
}
.dashboard-nav a span {
  width: 1.15rem;
  text-align: center;
  font-size: 1rem;
}
.dashboard-nav a:hover {
  background: #204535;
}
.dashboard-nav a[aria-current="page"] {
  background: #c9efd6;
  color: #153b2c;
}
.dashboard-body {
  min-width: 0;
}
.dashboard-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem;
  min-height: 4.2rem;
  padding: 0.7rem clamp(1rem, 3.5vw, 3rem);
  background: white;
  border-bottom: 1px solid #d8e2db;
}
.account-nav {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}
.account-nav button {
  flex-shrink: 0;
  background: white;
  color: #185a40;
}
.account-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: min(13rem, 48vw);
}
:where(a, button, input, select):focus-visible {
  outline: 2px solid #31895d;
  outline-offset: 3px;
}

@media (max-width: 48rem) {
  .dashboard {
    grid-template-columns: minmax(0, 1fr);
  }
  .sidebar {
    padding: 0.8rem 1rem;
  }
  .dashboard-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.65rem;
  }
  .dashboard-nav a {
    padding: 0.45rem 0.5rem;
    font-size: 0.82rem;
  }
}

@media (max-width: 38rem) {
  fieldset {
    grid-template-columns: 1fr;
  }
}
</style>

<script setup>
import { computed, onMounted, ref } from "vue";
import { api, auth, errorMessage, money } from "./api";

const props = defineProps({ token: { type: String, required: true } });
const emit = defineEmits(["expired", "shop", "book"]);
const rows = ref([]);
const page = ref(1);
const hasNext = ref(false);
const busy = ref(false);
const error = ref("");
const notice = ref("");
const editing = ref(null);
const action = ref("");
const reference = ref("");
const file = ref(null);
const day = ref("");
const earliest = ref("");
const latest = ref("");
const shopTimezone = ref("Africa/Mogadishu");
const slots = ref([]);
const newTime = ref("");
const searched = ref(false);
const authHeaders = computed(() => auth(props.token));

const payments = {
  awaiting: "Awaiting payment",
  submitted: "Under review",
  approved: "Approved",
  rejected: "Proof rejected",
  expired: "Payment window expired",
};

function format(value, timezone = "Africa/Mogadishu") {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function run(task) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  notice.value = "";

  try {
    await task();
  } catch (failure) {
    if (failure.response?.status === 401) emit("expired");
    else error.value = errorMessage(failure);
  } finally {
    busy.value = false;
  }
}

async function load(next = page.value) {
  const { data } = await api.get("/customer/appointments", {
    ...authHeaders.value,
    params: { page: next },
  });
  rows.value = data.data;
  page.value = next;
  hasNext.value = Boolean(data.next_page_url);
}

function open(row, type) {
  editing.value = row.id;
  action.value = type;
  reference.value = "";
  file.value = null;
  day.value = "";
  slots.value = [];
  newTime.value = "";
  searched.value = false;
  error.value = "";

  if (type === "reschedule") {
    run(async () => {
      const { data } = await api.get(
        "/booking/shops/" + encodeURIComponent(row.shop.slug),
      );
      earliest.value = data.data.first_date;
      latest.value = data.data.last_date;
      day.value = earliest.value;
      shopTimezone.value = data.data.timezone;
    });
  }
}

function submitProof(row) {
  return run(async () => {
    if (!file.value) return;
    const form = new FormData();
    form.append("reference", reference.value);
    form.append("proof", file.value);
    await api.post(
      "/customer/appointments/" + row.id + "/proof",
      form,
      authHeaders.value,
    );
    editing.value = null;
    await load();
    notice.value = "Payment proof sent for review.";
  });
}

function cancel(row) {
  return run(async () => {
    await api.post(
      "/customer/appointments/" + row.id + "/cancel",
      {},
      authHeaders.value,
    );
    editing.value = null;
    await load();
    notice.value = "Your booking was canceled.";
  });
}

function findNewTimes(row) {
  return run(async () => {
    slots.value = [];
    newTime.value = "";
    const { data } = await api.get(
      "/booking/shops/" + encodeURIComponent(row.shop.slug) + "/availability",
      {
        params: {
          date: day.value,
          service_id: row.service_id,
          barber_id: row.barber_id,
          chair_id: row.chair_id,
        },
      },
    );
    slots.value = data.data.slots.filter(
      (slot) =>
        new Date(slot.starts_at).getTime() !==
        new Date(row.starts_at).getTime(),
    );
    searched.value = true;
  });
}

function requestReschedule(row) {
  return run(async () => {
    await api.post(
      "/customer/appointments/" + row.id + "/reschedule",
      { starts_at: newTime.value },
      authHeaders.value,
    );
    editing.value = null;
    await load();
    notice.value =
      "Reschedule requested. Your original time stays booked until the shop approves the change.";
  });
}

onMounted(() => run(() => load(1)));
</script>

<template>
  <section class="stack" aria-labelledby="appointments">
    <div class="page-head">
      <div>
        <h1 id="appointments">My appointments</h1>
        <p>Check your bookings and payment status.</p>
      </div>
      <div class="actions">
        <button class="primary" type="button" @click="$emit('book')">
          Book appointment
        </button>
        <button type="button" :disabled="busy" @click="run(() => load())">
          Refresh
        </button>
      </div>
    </div>
    <p v-if="error" class="feedback error" role="alert">{{ error }}</p>
    <p v-if="notice" class="feedback success" role="status">{{ notice }}</p>
    <p v-if="busy && !rows.length" class="panel" role="status">
      Loading appointments…
    </p>
    <p v-else-if="!rows.length && !error" class="panel">
      You haven’t made a booking yet.
    </p>

    <article v-for="row in rows" :key="row.id" class="panel appointment">
      <div class="page-head">
        <div>
          <button
            class="text-button"
            type="button"
            @click="$emit('shop', row.shop.slug)"
          >
            {{ row.shop.name }}
          </button>
          <h2>{{ row.service }}</h2>
        </div>
        <span class="chip">{{ row.status.replace("_", " ") }}</span>
      </div>
      <dl class="details">
        <div>
          <dt>Appointment</dt>
          <dd>{{ format(row.starts_at, row.timezone) }}</dd>
        </div>
        <div>
          <dt>Barber</dt>
          <dd>{{ row.barber || "To be assigned" }}</dd>
        </div>
        <div>
          <dt>Chair</dt>
          <dd>{{ row.chair || "Assigned chair" }}</dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>{{ money.format(row.price_cents / 100) }}</dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>{{ payments[row.payment_status] || row.payment_status }}</dd>
        </div>
      </dl>

      <p v-if="row.payment_note" class="feedback">{{ row.payment_note }}</p>
      <p v-if="row.requested_start">
        Reschedule requested for
        {{ format(row.requested_start, row.timezone) }}.
      </p>

      <template
        v-if="
          row.status === 'pending' &&
          ['awaiting', 'rejected'].includes(row.payment_status)
        "
      >
        <div class="instructions">
          <h3>How to pay</h3>
          <p>{{ row.payment_instructions }}</p>
          <p>
            Submit proof by {{ format(row.hold_until, row.timezone) }} to keep
            your booking.
          </p>
        </div>
        <div class="actions">
          <button class="primary" :disabled="busy" @click="open(row, 'proof')">
            Upload payment proof
          </button>
          <button :disabled="busy" @click="open(row, 'cancel')">
            Cancel booking
          </button>
        </div>
      </template>
      <button
        v-if="
          row.status === 'confirmed' && new Date(row.starts_at) > new Date()
        "
        :disabled="busy"
        @click="open(row, 'reschedule')"
      >
        Request reschedule
      </button>

      <div v-if="editing === row.id" class="form-card">
        <form
          v-if="action === 'proof'"
          class="stack"
          @submit.prevent="submitProof(row)"
        >
          <label
            >Transaction reference<input
              v-model.trim="reference"
              maxlength="120"
              required
          /></label>
          <label>
            Receipt or screenshot (up to 5 MB)
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              required
              @change="file = $event.target.files[0]"
            />
          </label>
          <div class="actions">
            <button class="primary" :disabled="busy">Send proof</button>
            <button type="button" :disabled="busy" @click="editing = null">
              Close
            </button>
          </div>
        </form>
        <div v-else-if="action === 'cancel'" class="stack">
          <p>Cancel this booking and release the time?</p>
          <div class="actions">
            <button class="primary" :disabled="busy" @click="cancel(row)">
              Confirm cancellation
            </button>
            <button :disabled="busy" @click="editing = null">
              Keep booking
            </button>
          </div>
        </div>
        <div v-else class="stack">
          <form class="actions" @submit.prevent="findNewTimes(row)">
            <label>
              New date
              <input
                v-model="day"
                type="date"
                :min="earliest"
                :max="latest"
                required
                @change="
                  slots = [];
                  newTime = '';
                  searched = false;
                "
              />
            </label>
            <button :disabled="busy">Find times</button>
          </form>
          <p v-if="searched && !slots.length">
            No alternative times on this date.
          </p>
          <label v-if="slots.length">
            New time
            <select v-model="newTime">
              <option disabled value="">Select a time</option>
              <option
                v-for="slot in slots"
                :key="slot.starts_at"
                :value="slot.starts_at"
              >
                {{ format(slot.starts_at, shopTimezone) }}
              </option>
            </select>
          </label>
          <div class="actions">
            <button
              class="primary"
              :disabled="busy || !newTime"
              @click="requestReschedule(row)"
            >
              Send request
            </button>
            <button :disabled="busy" @click="editing = null">Close</button>
          </div>
        </div>
      </div>
    </article>

    <div v-if="page > 1 || hasNext" class="actions">
      <button :disabled="busy || page === 1" @click="run(() => load(page - 1))">
        Previous
      </button>
      <button :disabled="busy || !hasNext" @click="run(() => load(page + 1))">
        Next
      </button>
    </div>
  </section>
</template>

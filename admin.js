const supabase = window.supabaseClient;
const loginPanel = document.getElementById("loginPanel");
const adminPanel = document.getElementById("adminPanel");
const loginForm = document.getElementById("loginForm");
const loginStatus = document.getElementById("loginStatus");
const pageStatus = document.getElementById("pageStatus");
const chaptersContainer = document.getElementById("chapters");
const initializeRow = document.getElementById("initializeRow");
const initializeButton = document.getElementById("initializeButton");

function showAdmin(authenticated) {
  loginPanel.hidden = authenticated;
  adminPanel.hidden = !authenticated;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function field(label, name, value, wide = false, multiline = false) {
  const control = multiline
    ? `<textarea name="${name}">${escapeHtml(value)}</textarea>`
    : `<input name="${name}" value="${escapeHtml(value)}">`;
  return `<label class="${wide ? "wide" : ""}">${label}${control}</label>`;
}

function renderChapter(chapter) {
  const card = document.createElement("article");
  card.className = "chapter";
  card.dataset.id = chapter.id;
  card.innerHTML = `
    <h2>Chapter ${escapeHtml(chapter.roman)} · ${escapeHtml(chapter.label)}</h2>
    <div class="fields">
      ${field("Navigation label", "label", chapter.label)}
      ${field("Chapter / yoga label", "yoga", chapter.yoga)}
      ${field("Heading", "heading", chapter.heading, true)}
      ${field("Description", "description", chapter.description, true, true)}
      ${field("Verse / shloka", "shloka", chapter.shloka, true, true)}
      ${field("Translation", "translation", chapter.translation, true, true)}
      ${field("Image path or HTTPS URL", "image", chapter.image, true)}
      ${field("Audio path or HTTPS URL", "audio", chapter.audio, true)}
    </div>
    <div class="upload-row">
      <label>Upload replacement image (PNG/JPEG/WebP, max 50 MB)
        <input type="file" data-upload="image" accept="image/png,image/jpeg,image/webp">
      </label>
      <button type="button" data-upload-button="image">Upload image</button>
    </div>
    <div class="upload-row">
      <label>Upload audio (MP3/WAV/OGG, max 50 MB)
        <input type="file" data-upload="audio" accept="audio/mpeg,audio/wav,audio/ogg">
      </label>
      <button type="button" data-upload-button="audio">Upload audio</button>
    </div>
    <div class="actions">
      <button type="button" data-save>Save chapter</button>
      <span class="status" role="status"></span>
    </div>`;

  card.querySelector("[data-save]").addEventListener("click", async event => {
    const button = event.currentTarget;
    const status = card.querySelector(".status");
    const payload = Object.fromEntries(
      [...card.querySelectorAll(".fields [name]")].map(control => [control.name, control.value.trim()])
    );
    button.disabled = true;
    status.textContent = "Saving…";
    try {
      const { error } = await supabase.from("chapters").update(payload).eq("id", chapter.id);
      if (error) throw error;
      card.querySelector("h2").textContent = `Chapter ${chapter.roman} · ${payload.label}`;
      status.textContent = "Saved.";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

  card.querySelectorAll("[data-upload-button]").forEach(button => {
    button.addEventListener("click", async () => {
      const kind = button.dataset.uploadButton;
      const fileInput = card.querySelector(`[data-upload="${kind}"]`);
      const status = card.querySelector(".status");
      const file = fileInput.files?.[0];
      if (!file) {
        status.textContent = `Choose an ${kind} file first.`;
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        status.textContent = "Files must be 50 MB or smaller.";
        return;
      }
      if (kind === "image" && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        status.textContent = "Choose a JPEG, PNG, or WebP image.";
        return;
      }
      if (kind === "audio" && !["audio/mpeg", "audio/wav", "audio/ogg", "audio/x-wav"].includes(file.type)) {
        status.textContent = "Choose an MP3, WAV, or OGG audio file.";
        return;
      }

      button.disabled = true;
      status.textContent = `Uploading ${kind}…`;
      const safeName = file.name.replace(/[^\w.-]+/g, "-").slice(-100);
      const objectPath = `chapter-${chapter.id}/${crypto.randomUUID()}-${safeName}`;
      try {
        const { error } = await supabase.storage.from("gita-media").upload(objectPath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false
        });
        if (error) throw error;
        const { data } = supabase.storage.from("gita-media").getPublicUrl(objectPath);
        card.querySelector(`[name="${kind}"]`).value = data.publicUrl;
        fileInput.value = "";
        status.textContent = `${kind[0].toUpperCase()}${kind.slice(1)} uploaded. Save the chapter to publish it.`;
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
  });

  return card;
}

async function loadChapters() {
  pageStatus.textContent = "Loading chapter content…";
  try {
    const { data, error } = await supabase.from("chapters")
      .select("id, roman, label, yoga, heading, description, shloka, translation, image, audio")
      .order("id");
    if (error) throw error;
    chaptersContainer.replaceChildren(...data.map(renderChapter));
    initializeRow.hidden = data.length !== 0;
    pageStatus.textContent = data.length === 18 ? "" : `${data.length} of 18 chapter records are present.`;
  } catch (error) {
    pageStatus.textContent = `Could not load chapters: ${error.message}`;
  }
}

function chapterFromSection(section, id) {
  const text = selector => {
    const element = section.querySelector(selector);
    if (!element) return "";
    const copy = element.cloneNode(true);
    copy.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith("\n"));
    return copy.textContent.trim();
  };
  const sceneBackground = section.querySelector(".scene-bg");
  const imageElement = sceneBackground?.querySelector("img");
  const imageMatch = sceneBackground?.getAttribute("style")?.match(/(?:--scene-image|background-image)\s*:\s*url\(['"]?([^'")]+)['"]?\)/i);
  const audio = (section.dataset.audio || "").replace(/\\/g, "/");
  return {
    id,
    roman: section.dataset.roman || String(id),
    label: section.dataset.title || "",
    yoga: text(".scene-eyebrow"),
    heading: text(".scene-title"),
    description: text(".scene-sub"),
    shloka: text(".shloka-text").replace(/^["“]|["”]$/g, "").trim(),
    translation: text(".shloka-trans"),
    image: imageElement?.getAttribute("src") || imageMatch?.[1] || "",
    audio
  };
}

async function importBuiltInChapters() {
  initializeButton.disabled = true;
  pageStatus.textContent = "Importing the built-in chapter content…";
  try {
    const response = await fetch("./mahabharat.html", { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load the public page (${response.status}).`);
    const source = new DOMParser().parseFromString(await response.text(), "text/html");
    const scenes = [...source.querySelectorAll("#scenes .scene")];
    if (scenes.length !== 18) throw new Error(`Expected 18 chapters in mahabharat.html; found ${scenes.length}.`);
    const rows = scenes.map(chapterFromSection);
    const { error } = await supabase.from("chapters").upsert(rows, { onConflict: "id" });
    if (error) throw error;
    pageStatus.textContent = "Imported the 18 built-in chapters.";
    await loadChapters();
  } catch (error) {
    pageStatus.textContent = `Import failed: ${error.message}`;
  } finally {
    initializeButton.disabled = false;
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!supabase) {
    loginStatus.textContent = "Configure Supabase in supabase-config.js first.";
    return;
  }
  loginStatus.textContent = "Signing in…";
  try {
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: document.getElementById("email").value.trim(),
      password: document.getElementById("password").value
    });
    if (signInError) throw signInError;
    const { data, error } = await supabase.rpc("is_site_admin");
    if (error) throw error;
    if (data !== true) {
      await supabase.auth.signOut();
      throw new Error("This account is not authorized as a site admin.");
    }
    loginForm.reset();
    loginStatus.textContent = "";
    showAdmin(true);
    await loadChapters();
  } catch (error) {
    loginStatus.textContent = error.message;
  }
});

document.getElementById("logoutButton").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    pageStatus.textContent = `Sign out failed: ${error.message}`;
    return;
  }
  showAdmin(false);
  chaptersContainer.replaceChildren();
  pageStatus.textContent = "Signed out.";
});

initializeButton.addEventListener("click", importBuiltInChapters);

async function initializeAdmin() {
  if (!supabase) {
    showAdmin(false);
    pageStatus.textContent = "Configure the Supabase project URL and anon key in supabase-config.js first.";
    return;
  }
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    pageStatus.textContent = `Could not check admin session: ${error.message}`;
    return;
  }
  if (!session) {
    showAdmin(false);
    return;
  }
  const { data, error: adminError } = await supabase.rpc("is_site_admin");
  if (adminError || data !== true) {
    await supabase.auth.signOut();
    showAdmin(false);
    pageStatus.textContent = adminError?.message || "This account is not authorized as a site admin.";
    return;
  }
  showAdmin(true);
  await loadChapters();
}

initializeAdmin();

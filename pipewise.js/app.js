/* =========================================================
   PIPEWISE - APP.JS
   Supabase Authentication + Customers + Inspection
   + Knowledge Cards + Multiple Photo/Video Media
   ========================================================= */


/* =========================================================
   1. SUPABASE CONFIG
   ========================================================= */

const SUPABASE_URL =
  "https://cgeqmyeridxutpsimhym.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_QIU2m6XCLptlzqCERsQcBw_7iaUOBec";


/* =========================================================
   2. CONSTANTS
   ========================================================= */

const STORAGE_BUCKET = "Helfola";

const MAX_KNOWLEDGE_PHOTO_SIZE =
  8 * 1024 * 1024; // 8 MB

const MAX_KNOWLEDGE_VIDEO_SIZE =
  50 * 1024 * 1024; // 50 MB


/* =========================================================
   3. SUPABASE CLIENT
   ========================================================= */

let supabaseClient = null;

if (
  typeof window.supabase !== "undefined" &&
  SUPABASE_PUBLISHABLE_KEY
) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  window.pipewiseDB = supabaseClient;
}


/* =========================================================
   4. SUPABASE HELPER
   ========================================================= */

function getSupabase() {

  if (!supabaseClient) {

    console.error(
      "Supabase is not configured. Add your Publishable Key in app.js."
    );

    return null;
  }

  return supabaseClient;
}


/* =========================================================
   5. GET CURRENT USER
   ========================================================= */

async function getCurrentUser() {

  const client = getSupabase();

  if (!client) {
    return null;
  }

  const {
    data,
    error
  } = await client.auth.getUser();

  if (error) {

    console.error(
      "Unable to get current user:",
      error.message
    );

    return null;
  }

  return data.user || null;
}


/* =========================================================
   6. LOGIN
   ========================================================= */

async function loginUser(email, password) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data,
    error
  } = await client.auth.signInWithPassword({
    email: email.trim(),
    password: password
  });

  if (error) {
    throw error;
  }

  return data;
}


/* =========================================================
   7. SIGN UP
   ========================================================= */

async function signupUser(email, password) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data,
    error
  } = await client.auth.signUp({
    email: email.trim(),
    password: password
  });

  if (error) {
    throw error;
  }

  return data;
}


/* =========================================================
   8. GOOGLE LOGIN
   ========================================================= */

async function loginWithGoogle() {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data,
    error
  } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo:
        window.location.origin +
        "/dashboard.html"
    }
  });

  if (error) {
    throw error;
  }

  return data;
}


/* =========================================================
   9. LOGOUT
   ========================================================= */

async function logoutUser() {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const {
    error
  } = await client.auth.signOut();

  if (error) {

    console.error(
      "Logout failed:",
      error.message
    );

    throw error;
  }

  window.location.href = "login.html";
}


/* =========================================================
   10. PASSWORD RESET
   ========================================================= */

async function resetPassword(email) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const redirectUrl =
    window.location.origin +
    "/reset-password.html";

  const {
    data,
    error
  } = await client.auth.resetPasswordForEmail(
    email.trim(),
    {
      redirectTo: redirectUrl
    }
  );

  if (error) {
    throw error;
  }

  return data;
}


/* =========================================================
   11. CUSTOMERS
   ========================================================= */


/* ---------- GET CUSTOMERS ---------- */

async function getCustomers() {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const {
    data,
    error
  } = await client
    .from("customers")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", {
      ascending: false
    });

  if (error) {

    console.error(
      "Customer loading error:",
      error.message
    );

    throw error;
  }

  return data || [];
}


/* ---------- ADD CUSTOMER ---------- */

async function addCustomer(customer) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const {
    data,
    error
  } = await client
    .from("customers")
    .insert([
      {
        user_id: user.id,
        name: customer.name,
        phone: customer.phone || null,
        email: customer.email || null,
        address: customer.address || null
      }
    ])
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}


/* ---------- DELETE CUSTOMER ---------- */

async function deleteCustomer(customerId) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const {
    error
  } = await client
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("user_id", user.id);

  if (error) {
    throw error;
  }
}


/* =========================================================
   12. INSPECTION CUSTOMER DROPDOWN
   ========================================================= */

async function loadInspectionCustomers() {

  const select =
    document.getElementById("customer");

  const emptyState =
    document.getElementById("customerEmpty");

  const errorState =
    document.getElementById("customerError");

  if (!select) {
    return;
  }

  if (emptyState) {
    emptyState.style.display = "none";
  }

  if (errorState) {
    errorState.style.display = "none";
  }

  try {

    const customers =
      await getCustomers();

    select.innerHTML = "";

    const placeholder =
      document.createElement("option");

    placeholder.value = "";

    placeholder.textContent =
      "Select customer";

    select.appendChild(
      placeholder
    );

    if (customers.length === 0) {

      if (emptyState) {
        emptyState.style.display =
          "block";
      }

      return;
    }

    customers.forEach(
      function(customer) {

        const option =
          document.createElement("option");

        option.value =
          customer.id;

        const customerName =
          customer.name ||
          customer.full_name ||
          customer.customer_name ||
          "Customer";

        option.textContent =
          customerName;

        select.appendChild(
          option
        );
      }
    );

  } catch (error) {

    console.error(error);

    if (errorState) {

      errorState.style.display =
        "block";

      errorState.textContent =
        error.message ||
        "Unable to load customers.";
    }
  }
}


/* =========================================================
   13. INSPECTION PAGE
   ========================================================= */

async function initializeInspectionPage() {

  const inspectionContent =
    document.getElementById(
      "inspectionContent"
    );

  const loadingCard =
    document.getElementById(
      "loadingCard"
    );

  if (!inspectionContent) {
    return;
  }

  try {

    const user =
      await getCurrentUser();

    if (!user) {

      window.location.href =
        "login.html";

      return;
    }

    await loadInspectionCustomers();

    if (loadingCard) {
      loadingCard.style.display =
        "none";
    }

    inspectionContent.style.display =
      "block";

  } catch (error) {

    console.error(error);

    if (loadingCard) {
      loadingCard.style.display =
        "none";
    }

    inspectionContent.style.display =
      "block";
  }
}


/* =========================================================
   14. ADD INSPECTION
   ========================================================= */

async function addInspection(inspection) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const {
    data,
    error
  } = await client
    .from("inspections")
    .insert({
      user_id: user.id,

      customer_id:
        inspection.customerId,

      inspection_type:
        inspection.inspectionType,

      inspection_date:
        inspection.inspectionDate,

      location:
        inspection.location || null,

      findings:
        inspection.findings || null,

      status:
        "pending",

      ai_result:
        null,

      ai_confirmed:
        false,

      ai_feedback:
        null
    })
    .select()
    .single();

  if (error) {

    console.error(
      "Add inspection error:",
      error
    );

    throw error;
  }

  return data;
}


/* =========================================================
   15. GET INSPECTIONS BY CUSTOMER
   ========================================================= */

async function getInspectionsByCustomer(
  customerId
) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  const {
    data,
    error
  } = await client
    .from("inspections")
    .select(`
      id,
      user_id,
      customer_id,
      inspection_type,
      inspection_date,
      location,
      findings,
      status,
      ai_result,
      ai_confirmed,
      ai_feedback,
      created_at,
      updated_at
    `)
    .eq("user_id", user.id)
    .eq("customer_id", customerId)
    .order("inspection_date", {
      ascending: false
    });

  if (error) {
    throw error;
  }

  return data || [];
}


/* =========================================================
   16. INSPECTION PHOTO UPLOAD
   ========================================================= */

async function uploadInspectionPhotos(
  inspectionId,
  files
) {

  const client = getSupabase();

  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error("Please login first.");
  }

  if (!files || files.length === 0) {
    return [];
  }

  const uploadedPhotos = [];

  for (const file of files) {

    const safeFileName =
      file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );

    const storagePath =
      `${user.id}/${inspectionId}/${crypto.randomUUID()}-${safeFileName}`;

    const {
      error: uploadError
    } = await client
      .storage
      .from(STORAGE_BUCKET)
      .upload(
        storagePath,
        file,
        {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type
        }
      );

    if (uploadError) {

      console.error(
        "Photo upload error:",
        uploadError
      );

      throw uploadError;
    }

    const {
      data,
      error: databaseError
    } = await client
      .from("inspection_photos")
      .insert({
        user_id: user.id,
        inspection_id: inspectionId,
        storage_path: storagePath,
        file_name: file.name
      })
      .select()
      .single();

    if (databaseError) {

      await client
        .storage
        .from(STORAGE_BUCKET)
        .remove([
          storagePath
        ]);

      throw databaseError;
    }

    uploadedPhotos.push(data);
  }

  return uploadedPhotos;
}


/* =========================================================
   17. KNOWLEDGE MEDIA HELPERS
   ========================================================= */


/* ---------- NORMALIZE FILES ---------- */

function normalizeFiles(files) {

  if (!files) {
    return [];
  }

  return Array.from(files);
}


/* ---------- GET MEDIA TYPE ---------- */

function getKnowledgeMediaType(file) {

  if (!file || !file.type) {
    throw new Error(
      "Unable to detect file type."
    );
  }

  if (
    file.type.startsWith("image/")
  ) {
    return "photo";
  }

  if (
    file.type.startsWith("video/")
  ) {
    return "video";
  }

  throw new Error(
    `${file.name} is not a supported photo or video file.`
  );
}


/* ---------- VALIDATE MEDIA ---------- */

function validateKnowledgeMediaFile(file) {

  const mediaType =
    getKnowledgeMediaType(file);

  if (mediaType === "photo") {

    if (
      file.size >
      MAX_KNOWLEDGE_PHOTO_SIZE
    ) {

      throw new Error(
        `${file.name} is larger than 8 MB.`
      );
    }

    const allowedPhotoTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (
      !allowedPhotoTypes.includes(
        file.type
      )
    ) {

      throw new Error(
        `${file.name}: use JPG, PNG or WebP.`
      );
    }
  }


  if (mediaType === "video") {

    if (
      file.size >
      MAX_KNOWLEDGE_VIDEO_SIZE
    ) {

      throw new Error(
        `${file.name} is larger than 50 MB.`
      );
    }

    const allowedVideoTypes = [
      "video/mp4",
      "video/webm",
      "video/quicktime"
    ];

    if (
      !allowedVideoTypes.includes(
        file.type
      )
    ) {

      throw new Error(
        `${file.name}: use MP4, WebM or MOV.`
      );
    }
  }

  return mediaType;
}


/* ---------- SAFE FILE NAME ---------- */

function makeSafeFileName(fileName) {

  return fileName.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );
}


/* =========================================================
   18. UPLOAD ONE KNOWLEDGE MEDIA FILE
   ========================================================= */

async function uploadOneKnowledgeMedia(
  user,
  knowledgeId,
  file
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const mediaType =
    validateKnowledgeMediaFile(file);

  const safeFileName =
    makeSafeFileName(file.name);

  const storagePath =
    `${user.id}/knowledge/${knowledgeId}/${crypto.randomUUID()}-${safeFileName}`;


  /* ---------- STORAGE UPLOAD ---------- */

  const {
    error: uploadError
  } = await client
    .storage
    .from(STORAGE_BUCKET)
    .upload(
      storagePath,
      file,
      {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      }
    );


  if (uploadError) {

    console.error(
      "Knowledge media upload error:",
      uploadError
    );

    throw uploadError;
  }


  /* ---------- DATABASE RECORD ---------- */

  const {
    data,
    error: databaseError
  } = await client
    .from("knowledge_media")
    .insert({
      user_id: user.id,
      knowledge_id: knowledgeId,
      media_type: mediaType,
      storage_path: storagePath,
      file_name: file.name
    })
    .select()
    .single();


  if (databaseError) {

    /* Remove uploaded file if DB insert fails */

    await client
      .storage
      .from(STORAGE_BUCKET)
      .remove([
        storagePath
      ]);

    console.error(
      "Knowledge media database error:",
      databaseError
    );

    throw databaseError;
  }

  return data;
}


/* =========================================================
   19. ADD KNOWLEDGE
   Supports:
   photoFiles: File[]
   videoFiles: File[]
   mediaFiles: File[]
   legacy photoFile
   legacy videoFile
   ========================================================= */

async function addKnowledge(
  knowledge
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error(
      "Please login first."
    );
  }


  /* ---------- SAVE KNOWLEDGE CARD ---------- */

  const {
    data: knowledgeData,
    error: knowledgeError
  } = await client
    .from("knowledge")
    .insert({
      user_id: user.id,

      title:
        knowledge.title,

      category:
        knowledge.category,

      what_noticed:
        knowledge.whatNoticed,

      how_solved:
        knowledge.howSolved,

      important_things:
        knowledge.importantThings
    })
    .select()
    .single();


  if (knowledgeError) {

    console.error(
      "Add knowledge error:",
      knowledgeError
    );

    throw knowledgeError;
  }


  /* =====================================================
     COLLECT ALL MEDIA FILES
     ===================================================== */

  let mediaFiles = [];


  /* New format */

  if (
    knowledge.mediaFiles &&
    knowledge.mediaFiles.length
  ) {

    mediaFiles =
      mediaFiles.concat(
        normalizeFiles(
          knowledge.mediaFiles
        )
      );
  }


  if (
    knowledge.photoFiles &&
    knowledge.photoFiles.length
  ) {

    mediaFiles =
      mediaFiles.concat(
        normalizeFiles(
          knowledge.photoFiles
        )
      );
  }


  if (
    knowledge.videoFiles &&
    knowledge.videoFiles.length
  ) {

    mediaFiles =
      mediaFiles.concat(
        normalizeFiles(
          knowledge.videoFiles
        )
      );
  }


  /* Old single-file support */

  if (knowledge.photoFile) {

    mediaFiles.push(
      knowledge.photoFile
    );
  }

  if (knowledge.videoFile) {

    mediaFiles.push(
      knowledge.videoFile
    );
  }


  /* Remove duplicate File objects */

  mediaFiles =
    Array.from(
      new Set(mediaFiles)
    );


  /* =====================================================
     UPLOAD MEDIA
     ===================================================== */

  const uploadedMedia = [];

  try {

    for (
      const file of mediaFiles
    ) {

      const media =
        await uploadOneKnowledgeMedia(
          user,
          knowledgeData.id,
          file
        );

      uploadedMedia.push(
        media
      );
    }

  } catch (error) {

    console.error(
      "Knowledge media upload failed:",
      error
    );


    /* -----------------------------------------
       CLEANUP MEDIA ALREADY UPLOADED
       ----------------------------------------- */

    for (
      const media of uploadedMedia
    ) {

      try {

        await client
          .storage
          .from(STORAGE_BUCKET)
          .remove([
            media.storage_path
          ]);

      } catch (
        cleanupError
      ) {

        console.error(
          "Storage cleanup error:",
          cleanupError
        );
      }
    }


    /* Delete media DB records */

    if (
      uploadedMedia.length
    ) {

      await client
        .from("knowledge_media")
        .delete()
        .eq(
          "knowledge_id",
          knowledgeData.id
        )
        .eq(
          "user_id",
          user.id
        );
    }


    /* Delete knowledge card */

    await client
      .from("knowledge")
      .delete()
      .eq(
        "id",
        knowledgeData.id
      )
      .eq(
        "user_id",
        user.id
      );


    throw error;
  }


  return {
    ...knowledgeData,

    media:
      uploadedMedia
  };
}


/* =========================================================
   20. GET KNOWLEDGE CARDS
   Includes media[]
   ========================================================= */

async function getKnowledge() {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error(
      "Please login first."
    );
  }


  /* ---------- GET CARDS ---------- */

  const {
    data,
    error
  } = await client
    .from("knowledge")
    .select(`
      id,
      user_id,
      title,
      category,
      what_noticed,
      how_solved,
      important_things,
      created_at
    `)
    .eq(
      "user_id",
      user.id
    )
    .order(
      "created_at",
      {
        ascending: false
      }
    );


  if (error) {

    console.error(
      "Get knowledge error:",
      error
    );

    throw error;
  }


  const knowledgeCards =
    data || [];


  /* ---------- GET MEDIA ---------- */

  if (
    knowledgeCards.length === 0
  ) {

    return [];
  }


  const {
    data: mediaData,
    error: mediaError
  } = await client
    .from("knowledge_media")
    .select(`
      id,
      user_id,
      knowledge_id,
      media_type,
      storage_path,
      file_name,
      created_at
    `)
    .eq(
      "user_id",
      user.id
    )
    .order(
      "created_at",
      {
        ascending: true
      }
    );


  if (mediaError) {

    console.error(
      "Get knowledge media error:",
      mediaError
    );

    throw mediaError;
  }


  const media =
    mediaData || [];


  /* ---------- ATTACH MEDIA TO CARD ---------- */

  return knowledgeCards.map(
    function(card) {

      return {
        ...card,

        media:
          media.filter(
            function(item) {

              return (
                item.knowledge_id ===
                card.id
              );
            }
          )
      };
    }
  );
}


/* =========================================================
   21. GET MEDIA FOR ONE KNOWLEDGE CARD
   ========================================================= */

async function getKnowledgeMedia(
  knowledgeId
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error(
      "Please login first."
    );
  }


  /* ---------- VERIFY CARD OWNER ---------- */

  const {
    data: knowledge,
    error: knowledgeError
  } = await client
    .from("knowledge")
    .select("id")
    .eq(
      "id",
      knowledgeId
    )
    .eq(
      "user_id",
      user.id
    )
    .single();


  if (knowledgeError) {

    throw new Error(
      "Knowledge card not found."
    );
  }


  /* ---------- GET MEDIA ---------- */

  const {
    data,
    error
  } = await client
    .from("knowledge_media")
    .select(`
      id,
      user_id,
      knowledge_id,
      media_type,
      storage_path,
      file_name,
      created_at
    `)
    .eq(
      "knowledge_id",
      knowledge.id
    )
    .eq(
      "user_id",
      user.id
    )
    .order(
      "created_at",
      {
        ascending: true
      }
    );


  if (error) {
    throw error;
  }

  return data || [];
}


/* =========================================================
   22. ADD MORE MEDIA LATER
   ========================================================= */

async function addKnowledgeMedia(
  knowledgeId,
  files
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error(
      "Please login first."
    );
  }


  const normalizedFiles =
    normalizeFiles(files);


  if (
    normalizedFiles.length === 0
  ) {

    return [];
  }


  /* ---------- VERIFY CARD ---------- */

  const {
    data: knowledge,
    error: knowledgeError
  } = await client
    .from("knowledge")
    .select("id")
    .eq(
      "id",
      knowledgeId
    )
    .eq(
      "user_id",
      user.id
    )
    .single();


  if (
    knowledgeError ||
    !knowledge
  ) {

    throw new Error(
      "Knowledge card not found."
    );
  }


  const uploadedMedia = [];


  try {

    for (
      const file of normalizedFiles
    ) {

      const media =
        await uploadOneKnowledgeMedia(
          user,
          knowledge.id,
          file
        );

      uploadedMedia.push(
        media
      );
    }

  } catch (error) {

    /* -----------------------------------------
       CLEANUP ONLY THIS BATCH
       Existing media stays safe.
       ----------------------------------------- */

    for (
      const media of uploadedMedia
    ) {

      try {

        await client
          .storage
          .from(STORAGE_BUCKET)
          .remove([
            media.storage_path
          ]);

      } catch (
        cleanupError
      ) {

        console.error(
          "Media cleanup error:",
          cleanupError
        );
      }
    }


    if (
      uploadedMedia.length
    ) {

      for (
        const media of uploadedMedia
      ) {

        await client
          .from("knowledge_media")
          .delete()
          .eq(
            "id",
            media.id
          )
          .eq(
            "user_id",
            user.id
          );
      }
    }


    throw error;
  }


  return uploadedMedia;
}


/* =========================================================
   23. DELETE KNOWLEDGE MEDIA
   ========================================================= */

async function deleteKnowledgeMedia(
  mediaId
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  const user =
    await getCurrentUser();

  if (!user) {
    throw new Error(
      "Please login first."
    );
  }


  /* ---------- GET MEDIA ---------- */

  const {
    data: media,
    error: mediaError
  } = await client
    .from("knowledge_media")
    .select(`
      id,
      user_id,
      knowledge_id,
      storage_path
    `)
    .eq(
      "id",
      mediaId
    )
    .eq(
      "user_id",
      user.id
    )
    .single();


  if (
    mediaError ||
    !media
  ) {

    throw new Error(
      "Media not found."
    );
  }


  /* ---------- DELETE STORAGE FILE ---------- */

  const {
    error: storageError
  } = await client
    .storage
    .from(STORAGE_BUCKET)
    .remove([
      media.storage_path
    ]);


  if (storageError) {

    console.error(
      "Storage delete error:",
      storageError
    );

    throw storageError;
  }


  /* ---------- DELETE DB RECORD ---------- */

  const {
    error: databaseError
  } = await client
    .from("knowledge_media")
    .delete()
    .eq(
      "id",
      mediaId
    )
    .eq(
      "user_id",
      user.id
    );


  if (databaseError) {
    throw databaseError;
  }


  return true;
}


/* =========================================================
   24. GET KNOWLEDGE MEDIA URL
   Private bucket compatible
   ========================================================= */

async function getKnowledgeMediaUrl(
  storagePath
) {

  const client = getSupabase();

  if (!client) {
    throw new Error(
      "Supabase is not configured."
    );
  }

  if (!storagePath) {
    return null;
  }


  const {
    data,
    error
  } = await client
    .storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(
      storagePath,
      60 * 60
    );


  if (error) {

    console.error(
      "Create media URL error:",
      error
    );

    return null;
  }


  return data?.signedUrl || null;
}


/* =========================================================
   25. AUTH STATE LISTENER
   ========================================================= */

function initializeAuthListener() {

  const client =
    getSupabase();

  if (!client) {
    return;
  }

  client.auth.onAuthStateChange(
    function(
      event,
      session
    ) {

      console.log(
        "Auth event:",
        event
      );

      if (session) {

        console.log(
          "User logged in:",
          session.user.email
        );
      }
    }
  );
}


/* =========================================================
   26. LOGIN PAGE
   ========================================================= */

function initializeLoginPage() {

  const loginForm =
    document.getElementById(
      "loginForm"
    );

  if (!loginForm) {
    return;
  }


  loginForm.addEventListener(
    "submit",
    async function(event) {

      event.preventDefault();

      const emailInput =
        document.getElementById(
          "email"
        );

      const passwordInput =
        document.getElementById(
          "password"
        );

      const email =
        emailInput
          ? emailInput.value.trim()
          : "";

      const password =
        passwordInput
          ? passwordInput.value
          : "";


      if (!email || !password) {

        alert(
          "Please enter your email and password."
        );

        return;
      }


      try {

        await loginUser(
          email,
          password
        );

        window.location.href =
          "dashboard.html";

      } catch (error) {

        console.error(error);

        alert(
          error.message ||
          "Login failed."
        );
      }
    }
  );


  /* ---------- GOOGLE ---------- */

  const googleButton =
    document.getElementById(
      "googleLoginBtn"
    );

  if (googleButton) {

    googleButton.addEventListener(
      "click",
      async function() {

        try {

          await loginWithGoogle();

        } catch (error) {

          console.error(error);

          alert(
            error.message ||
            "Google login failed."
          );
        }
      }
    );
  }
}


/* =========================================================
   27. LOGOUT BUTTONS
   ========================================================= */

function initializeLogoutButtons() {

  const logoutButtons =
    document.querySelectorAll(
      "[data-logout]"
    );

  logoutButtons.forEach(
    function(button) {

      button.addEventListener(
        "click",
        async function() {

          try {

            await logoutUser();

          } catch (error) {

            console.error(error);

            alert(
              error.message ||
              "Sign out failed."
            );
          }
        }
      );
    }
  );
}


/* =========================================================
   28. PROTECT DASHBOARD
   ========================================================= */

async function protectDashboard() {

  const dashboard =
    document.getElementById(
      "dashboard"
    );

  if (!dashboard) {
    return;
  }

  const user =
    await getCurrentUser();

  if (!user) {

    window.location.href =
      "login.html";

    return;
  }
}


/* =========================================================
   29. PAGE INITIALIZATION
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  async function() {

    console.log(
      "Pipewise app initialized."
    );

    initializeAuthListener();

    initializeLoginPage();

    initializeLogoutButtons();

    await protectDashboard();

    await initializeInspectionPage();

  }
);


/* =========================================================
   30. GLOBAL FUNCTIONS
   ========================================================= */


/* ---------- AUTH ---------- */

window.loginUser =
  loginUser;

window.signupUser =
  signupUser;

window.loginWithGoogle =
  loginWithGoogle;

window.logoutUser =
  logoutUser;

window.resetPassword =
  resetPassword;

window.getCurrentUser =
  getCurrentUser;


/* ---------- CUSTOMERS ---------- */

window.getCustomers =
  getCustomers;

window.addCustomer =
  addCustomer;

window.deleteCustomer =
  deleteCustomer;

window.loadInspectionCustomers =
  loadInspectionCustomers;


/* ---------- KNOWLEDGE ---------- */

window.addKnowledge =
  addKnowledge;

window.getKnowledge =
  getKnowledge;

window.getKnowledgeMedia =
  getKnowledgeMedia;

window.addKnowledgeMedia =
  addKnowledgeMedia;

window.deleteKnowledgeMedia =
  deleteKnowledgeMedia;

window.getKnowledgeMediaUrl =
  getKnowledgeMediaUrl;


/* ---------- INSPECTIONS ---------- */

window.addInspection =
  addInspection;

window.getInspectionsByCustomer =
  getInspectionsByCustomer;

window.uploadInspectionPhotos =
  uploadInspectionPhotos;


/* ---------- SIGN OUT ALIAS ---------- */

window.pipewiseSignOut =
  async function() {

    await logoutUser();
  };


/* =========================================================
   END OF PIPEWISE APP.JS
   ========================================================= */
// ==========================================
// PIPEWISE APP
// ==========================================
// ==========================================
// SUPABASE CONFIG
// =========================================


// ==========================================
// LOGIN
// ==========================================

async function loginUser(email, password) {

  try {

    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",

        headers: {
          "apikey": SUPABASE_KEY,
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          email: email.trim(),
          password: password
        })
      }
    );

    const data = await response.json();


    // Login failed
    if (!response.ok) {

      console.error(
        "❌ Login failed:",
        JSON.stringify(data, null, 2)
      );

      return false;
    }


    // ======================================
    // SAVE SESSION
    // ======================================

    localStorage.setItem(
      "access_token",
      data.access_token
    );

    localStorage.setItem(
      "refresh_token",
      data.refresh_token
    );

    localStorage.setItem(
      "user_id",
      data.user.id
    );


    console.log("✅ Login successful");
    console.log("User ID:", data.user.id);


    // ======================================
    // GO TO CUSTOMERS
    // ======================================

    window.location.href = "customers.html";

    return true;


  } catch (error) {

    console.error(
      "❌ Network error:",
      error.message
    );

    return false;
  }
}
// ==========================================
// PIPEWISE CUSTOMERS
// ==========================================

async function loadCustomers() {
  const token = localStorage.getItem("access_token");

  if (!token) {
    console.error("❌ Please login first");
    return;
  }

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/customers?select=*&order=created_at.desc`,
      {
        method: "GET",
        headers: {
          "apikey": SUPABASE_KEY,
          "Authorization": `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "❌ Load customers failed:",
        JSON.stringify(data, null, 2)
      );
      return;
    }

    displayCustomers(data);

  } catch (error) {
    console.error("❌ Network error:", error.message);
  }
}


// ==========================================
// DISPLAY CUSTOMERS
// ==========================================

function displayCustomers(customers) {

  const list = document.getElementById("customersList");
  const total = document.getElementById("totalCustomers");
  const active = document.getElementById("activeCustomers");

  if (!list) return;

  if (total) {
    total.textContent = customers.length;
  }

  if (active) {
    active.textContent = customers.length;
  }

  if (customers.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">👥</div>

        <h3>No customers yet</h3>

        <p>
          Add your first customer to start managing
          your plumbing jobs.
        </p>

        <button
          class="primary-btn"
          id="emptyAddBtn"
          type="button"
        >
          + Add Customer
        </button>
      </div>
    `;

    connectAddButtons();
    return;
  }

  list.innerHTML = customers.map(customer => `
    <div class="customer-row">

      <div>
        <strong>${escapeHTML(customer.name || "Unnamed")}</strong>

        <p>
          ${escapeHTML(customer.phone || "No phone")}
        </p>
      </div>

      <div>
        <p>${escapeHTML(customer.email || "No email")}</p>
        <p>${escapeHTML(customer.address || "No address")}</p>
      </div>

    </div>
  `).join("");
}


// ==========================================
// ADD CUSTOMER
// ==========================================

async function saveCustomer(event) {

  event.preventDefault();

  const token = localStorage.getItem("access_token");
  const userId = localStorage.getItem("user_id");

  if (!token || !userId) {
    alert("Please login first.");
    return;
  }

  const name =
    document.getElementById("customerName").value.trim();

  const phone =
    document.getElementById("customerPhone").value.trim();

  const email =
    document.getElementById("customerEmail").value.trim();

  const address =
    document.getElementById("customerAddress").value.trim();

  if (!name || !phone) {
    alert("Name and phone are required.");
    return;
  }

  try {

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/customers`,
      {
        method: "POST",

        headers: {
          "apikey": SUPABASE_KEY,
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
          "Prefer": "return=representation"
        },

        body: JSON.stringify({
          user_id: userId,
          name: name,
          phone: phone,
          email: email || null,
          address: address || null
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error(
        "❌ Save customer failed:",
        JSON.stringify(data, null, 2)
      );

      alert("Could not save customer.");
      return;
    }

    console.log("✅ Customer saved:", data);

    // Clear form
    document.getElementById("customerForm").reset();

    // Hide form
    document.getElementById("customerFormSection").hidden = true;

    // Reload customers
    loadCustomers();

  } catch (error) {

    console.error(
      "❌ Network error:",
      error.message
    );

    alert("Network error.");
  }
}


// ==========================================
// ADD / CANCEL BUTTONS
// ==========================================

function connectAddButtons() {

  const addButton =
    document.getElementById("addCustomerBtn");

  const emptyButton =
    document.getElementById("emptyAddBtn");

  const formSection =
    document.getElementById("customerFormSection");

  const cancelButton =
    document.getElementById("cancelCustomerBtn");

  if (addButton) {
    addButton.onclick = () => {
      formSection.hidden = false;
    };
  }

  if (emptyButton) {
    emptyButton.onclick = () => {
      formSection.hidden = false;
    };
  }

  if (cancelButton) {
    cancelButton.onclick = () => {
      formSection.hidden = true;
    };
  }
}


// ==========================================
// HTML SECURITY
// ==========================================

function escapeHTML(value) {

  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


// ==========================================
// PAGE START
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

  connectAddButtons();

  const form =
    document.getElementById("customerForm");

  if (form) {
    form.addEventListener(
      "submit",
      saveCustomer
    );
  }

  loadCustomers();

});
// ==========================================
// SUPABASE CONNECTION
// ==========================================
const SUPABASE_URL =
  "https://vrujhzoshcqfrgmjihsl.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_MqAJ-aGzbgInISpQAs8hAA_c2QwAhjW";

async function getCustomers() {

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/customers?select=*`,
    {
      method: "GET",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`
      }
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("Customers error:", data);
    return;
  }

  console.log("Customers:", data);

  return data;
}

getCustomers();

// ===============================
// SUPABASE LOGIN
// ===============================
async function loginUser(email, password) {

  try {

    const response = await fetch(
      SUPABASE_URL + "/auth/v1/token?grant_type=password",
      {
        method: "POST",

        headers: {
          "apikey": SUPABASE_KEY,
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          email: email.trim(),
          password: password
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {

      console.error(
        "❌ Login failed:",
        data
      );

      alert(
        data.msg || "Login failed"
      );

      return false;
    }

    localStorage.setItem(
      "access_token",
      data.access_token
    );

    localStorage.setItem(
      "refresh_token",
      data.refresh_token
    );

    localStorage.setItem(
      "user_id",
      data.user.id
    );

    console.log("✅ Login successful");

    window.location.href =
      "customers.html";

    return true;

  } catch (error) {

    console.error(
      "❌ Network error:",
      error
    );

    alert("Network error");

    return false;
  }
}

// ===============================
// LOGIN FORM
// ===============================

const loginForm =
  document.getElementById("loginForm");

if (loginForm) {

  loginForm.addEventListener(
    "submit",
    async function(event) {

      event.preventDefault();

      const email =
        document.getElementById("email").value;

      const password =
        document.getElementById("password").value;

      if (!email || !password) {
        alert("Enter email and password");
        return;
      }

      await loginUser(
        email,
        password
      );

    }
  );
}


// ==========================================
// ADD KNOWLEDGE
// ==========================================

// ==========================================
// ADD KNOWLEDGE
// ==========================================

document.addEventListener("DOMContentLoaded", function () {

    const knowledgeForm =
        document.getElementById("knowledge-form");

    if (!knowledgeForm) {
        return;
    }

    knowledgeForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const title =
            document.getElementById("title").value.trim();

        const category =
            document.getElementById("category").value.trim();

        const problem =
            document.getElementById("problem").value.trim();

        const solution =
            document.getElementById("solution").value.trim();

        const tips =
            document.getElementById("tips").value.trim();


        if (!title || !category || !problem || !solution) {

            alert(
                "Please complete the required fields."
            );

            return;
        }


        const newKnowledge = {

            id: Date.now(),

            title: title,

            category: category,

            problem: problem,

            solution: solution,

            tips: tips,

            createdAt: new Date().toISOString()

        };


        let knowledgeList = [];

        const savedData =
            localStorage.getItem("helfolaKnowledge");


        if (savedData) {

            try {

                knowledgeList =
                    JSON.parse(savedData);

                if (!Array.isArray(knowledgeList)) {
                    knowledgeList = [];
                }

            } catch (error) {

                knowledgeList = [];

            }

        }


        knowledgeList.push(newKnowledge);


        localStorage.setItem(
            "helfolaKnowledge",
            JSON.stringify(knowledgeList)
        );


        knowledgeForm.reset();


        alert(
            "Knowledge saved successfully."
        );

    });

});
  
// ==========================================
// APPRENTICE SEARCH
// ==========================================

const apprenticeInput =
    document.getElementById("problem-search");

const apprenticeButton =
    document.querySelector(".search-button");

const apprenticeResults =
    document.getElementById("apprentice-results");


if (
    apprenticeInput &&
    apprenticeButton &&
    apprenticeResults
) {


    apprenticeButton.addEventListener(
        "click",
        searchApprenticeKnowledge
    );


    apprenticeInput.addEventListener(
        "keydown",
        function (event) {

            if (event.key === "Enter") {

                event.preventDefault();

                searchApprenticeKnowledge();

            }

        }
    );


    function searchApprenticeKnowledge() {

        const searchText =
            apprenticeInput.value
                .toLowerCase()
                .trim();


        if (!searchText) {

            apprenticeResults.innerHTML = `
                <div class="knowledge-empty">

                    <h3>Search for a plumbing problem</h3>

                    <p>
                        Describe the problem in your own words.
                    </p>

                </div>
            `;

            return;
        }


        let knowledgeList = [];

        try {

            knowledgeList =
                JSON.parse(
                    localStorage.getItem("helfolaKnowledge")
                ) || [];

        } catch (error) {

            knowledgeList = [];

        }


        const searchWords =
            searchText
                .split(/\s+/)
                .filter(Boolean);


        const results =
            knowledgeList.filter(function (item) {

                const searchableText = [

                    item.title || "",
                    item.category || "",
                    item.problem || "",
                    item.solution || "",
                    item.tips || ""

                ]
                .join(" ")
                .toLowerCase();


                return searchWords.every(function (word) {

                    return searchableText.includes(word);

                });

            });


        if (results.length === 0) {

            apprenticeResults.innerHTML = `
                <div class="knowledge-empty">

                    <h3>No matching knowledge found</h3>

                    <p>
                        Try describing the problem differently.
                    </p>

                </div>
            `;

            return;
        }


        apprenticeResults.innerHTML = `

            <p class="results-header">
                Relevant company knowledge
            </p>

            ${results.map(function (item, index) {

                return `

                    <div class="knowledge-card">

                        <h3>
                            ${escapeHTML(
                                item.title ||
                                "Plumbing Knowledge"
                            )}
                        </h3>

                        <p>
                            ${escapeHTML(
                                item.problem || ""
                            )}
                        </p>

                        <div class="knowledge-meta">
                            Company knowledge
                        </div>

                        <button
                            class="view-guidance-button"
                            data-index="${index}"
                        >
                            View Guidance →
                        </button>

                    </div>

                `;

            }).join("")}

        `;


        const buttons =
            apprenticeResults.querySelectorAll(
                ".view-guidance-button"
            );


        buttons.forEach(function (button) {

            button.addEventListener(
                "click",
                function () {

                    const index =
                        Number(
                            button.dataset.index
                        );


                    const selectedKnowledge =
                        results[index];


                    localStorage.setItem(
                        "selectedKnowledge",
                        JSON.stringify(
                            selectedKnowledge
                        )
                    );


                    window.location.href =
                        "guidance.html";

                }
            );

        });

    }

}



// ==========================================
// SAFE HTML
// ==========================================

function escapeHTML(value) {

    return String(value)

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#039;");

}

const photoInput =
    document.getElementById("knowledge-photo");

const photoPreview =
    document.getElementById("photo-preview");

const removePhoto =
    document.getElementById("remove-photo");


if (photoInput && photoPreview) {

    photoInput.addEventListener("change", function () {

        const file = photoInput.files[0];

        if (!file) {
            return;
        }

        const reader = new FileReader();

        reader.onload = function (event) {

            photoPreview.innerHTML = `
                <img
                    src="${event.target.result}"
                    alt="Evidence photo"
                >
            `;

            if (removePhoto) {
                removePhoto.style.display = "block";
            }

        };

        reader.readAsDataURL(file);

    });

}


if (removePhoto) {

    removePhoto.addEventListener("click", function () {

        photoInput.value = "";

        photoPreview.innerHTML = `
            <div class="photo-placeholder">

                <div class="photo-icon">
                    +
                </div>

                <strong>
                    Add job photo
                </strong>

                <span>
                    Photo helps apprentices understand the issue.
                </span>

            </div>
        `;

        removePhoto.style.display = "none";

    });

}
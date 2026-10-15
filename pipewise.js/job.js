
/*
  PIPEWISE — JOB MANAGEMENT

  Requires js/app.js:
  - supabaseClient
  - getCurrentUser()
*/

// CREATE JOB

async function createJob(job) {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Please login first.");
    }

    if (!job.customerId || !job.title?.trim()) {
        throw new Error(
            "Customer and job title are required."
        );
    }

    const { data, error } = await supabaseClient
        .from("jobs")
        .insert({
            user_id: user.id,
            customer_id: job.customerId,
            title: job.title.trim(),
            location: job.location?.trim() || null,
            scheduled_date: job.scheduledDate || null,
            status: "scheduled"
        })
        .select()
        .single();

    if (error) {
        console.error("Create job error:", error);
        throw error;
    }

    return data;
}


// GET ALL JOBS

async function getJobs() {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Please login first.");
    }

    const { data, error } = await supabaseClient
        .from("jobs")
        .select(`
            id,
            customer_id,
            title,
            location,
            scheduled_date,
            status,
            created_at,
            customers (
                name,
                phone,
                address
            )
        `)
        .eq("user_id", user.id)
        .order("created_at", {
            ascending: false
        });

    if (error) {
        console.error("Get jobs error:", error);
        throw error;
    }

    return data || [];
}


// GET SINGLE JOB

async function getJobById(jobId) {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Please login first.");
    }

    const { data, error } = await supabaseClient
        .from("jobs")
        .select(`
            *,
            customers (
                name,
                phone,
                email,
                address
            )
        `)
        .eq("id", jobId)
        .eq("user_id", user.id)
        .single();

    if (error) {
        console.error("Get job error:", error);
        throw error;
    }

    return data;
}


// UPDATE JOB STATUS

async function updateJobStatus(jobId, newStatus) {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Please login first.");
    }

    const allowedStatuses = [
        "scheduled",
        "in_progress",
        "completed",
        "cancelled"
    ];

    if (!allowedStatuses.includes(newStatus)) {
        throw new Error("Invalid job status.");
    }

    const { data, error } = await supabaseClient
        .from("jobs")
        .update({
            status: newStatus,
            updated_at: new Date().toISOString()
        })
        .eq("id", jobId)
        .eq("user_id", user.id)
        .select()
        .single();

    if (error) {
        console.error("Update job error:", error);
        throw error;
    }

    return data;
}


// EXPOSE FUNCTIONS TO HTML PAGES

window.createJob = createJob;
window.getJobs = getJobs;
window.getJobById = getJobById;
window.updateJobStatus = updateJobStatus;
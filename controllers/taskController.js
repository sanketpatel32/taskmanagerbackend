const Task = require("../models/Task");

// Create task
exports.createTask = async (req, res, next) => {
  try {
    const { title, description, dueDate, priority, status } = req.body || {};
    if (typeof title !== "string" || !title.trim()) return res.status(400).json({ error: "Title is required" });

    const task = await Task.create({
      user: req.user._id,
      title,
      description,
      dueDate,
      priority,
      status,
    });
    res.status(201).json(task);
  } catch (err) {
    next(err);
  }
};

// Get all tasks
exports.getTasks = async (req, res, next) => {
  try {
    const { order = "asc" } = req.query; // default asc
    if (order !== "asc" && order !== "desc") {
      return res.status(400).json({ error: "Order must be asc or desc" });
    }

    const tasks = await Task.aggregate([
      { $match: { user: req.user._id } },
      { $addFields: { undated: { $eq: [{ $ifNull: ["$dueDate", null] }, null] } } },
      { $sort: { undated: 1, dueDate: order === "asc" ? 1 : -1, _id: 1 } },
      { $project: { undated: 0 } }
    ]);

    res.json(tasks);
  } catch (err) {
    next(err);
  }
};


// Update task
exports.updateTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ error: "Expected task fields" });
    }
    const { title } = req.body;
    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
      return res.status(400).json({ error: "Title is required" });
    }

    const updates = ["title", "description", "dueDate", "priority", "status"];
    updates.forEach((field) => {
      if (field in req.body) task[field] = req.body[field];
    });

    await task.save();
    res.json(task);
  } catch (err) {
    next(err);
  }
};

// Delete task
exports.deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ error: "Task not found" });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

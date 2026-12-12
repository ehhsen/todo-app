import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(currentDirectory, "public")));

const todoSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    default: "",
    trim: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
});

const Todo = mongoose.models.Todo || mongoose.model("Todo", todoSchema);
let connectionPromise;

async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured.");
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI)
      .then(() => console.log("Connected to MongoDB"))
      .catch((error) => {
        connectionPromise = undefined;
        throw error;
      });
  }

  await connectionPromise;
}

app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

app.get("/", async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const allTodos = await Todo.find().sort({ date: -1 }).lean();
    const todos = search
      ? allTodos.filter((todo) =>
          `${todo.title} ${todo.description}`.toLowerCase().includes(search.toLowerCase()),
        )
      : allTodos;

    res.render("home", { todos, search });
  } catch (error) {
    next(error);
  }
});

app.post("/todo", async (req, res, next) => {
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const description =
    typeof req.body.description === "string" ? req.body.description.trim() : "";

  if (!title) {
    return res.status(400).send("A todo title is required.");
  }

  try {
    await Todo.create({ title, description });
    res.redirect("/");
  } catch (error) {
    next(error);
  }
});

app.post("/todo/:id/update", async (req, res, next) => {
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const description =
    typeof req.body.description === "string" ? req.body.description.trim() : "";

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).send("Invalid todo ID.");
  }

  if (!title) {
    return res.status(400).send("A todo title is required.");
  }

  try {
    const todo = await Todo.findByIdAndUpdate(
      req.params.id,
      { title, description },
      { new: true, runValidators: true },
    );

    if (!todo) {
      return res.status(404).send("Todo not found.");
    }

    res.redirect("/");
  } catch (error) {
    next(error);
  }
});

app.post("/todo/:id/delete", async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).send("Invalid todo ID.");
  }

  try {
    const todo = await Todo.findByIdAndDelete(req.params.id);

    if (!todo) {
      return res.status(404).send("Todo not found.");
    }

    res.redirect("/");
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  console.error("Todo app request failed:", error);
  res.status(500).send("The todo app could not complete your request. Check the server logs.");
});

if (process.env.VERCEL !== "1") {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Todo app is running at http://localhost:${port}`);
  });
}

export default app;

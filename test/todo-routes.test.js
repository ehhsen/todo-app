import assert from "node:assert/strict";
import { after, test } from "node:test";
import mongoose from "mongoose";

process.env.VERCEL = "1";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/todo-app-tests";

const originalConnect = mongoose.connect;
mongoose.connect = async () => mongoose;

const { default: app } = await import("../index.js");
const Todo = mongoose.model("Todo");
const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));

const address = server.address();
if (!address || typeof address === "string") {
  throw new Error("Test server did not start.");
}

const baseUrl = `http://127.0.0.1:${address.port}`;
const todoId = "507f1f77bcf86cd799439011";

async function postForm(path, values) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(values),
    redirect: "manual",
  });
}

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  mongoose.connect = originalConnect;
});

test("renders edit and delete controls for each todo", async () => {
  const originalFind = Todo.find;
  Todo.find = () => ({
    sort() {
      return this;
    },
    lean: async () => [
      {
        _id: todoId,
        title: "Test todo",
        description: "Test details",
        date: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
  });

  try {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(html, new RegExp(`action="/todo/${todoId}/update"`));
    assert.match(html, new RegExp(`action="/todo/${todoId}/delete"`));
    assert.match(html, /Save changes/);
  } finally {
    Todo.find = originalFind;
  }
});

test("updates a todo and redirects", async () => {
  const originalFindByIdAndUpdate = Todo.findByIdAndUpdate;
  let updateCall;
  Todo.findByIdAndUpdate = async (...args) => {
    updateCall = args;
    return { _id: todoId };
  };

  try {
    const response = await postForm(`/todo/${todoId}/update`, {
      title: "  Updated title  ",
      description: "  Updated details  ",
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), "/");
    assert.deepEqual(updateCall, [
      todoId,
      { title: "Updated title", description: "Updated details" },
      { new: true, runValidators: true },
    ]);
  } finally {
    Todo.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test("rejects invalid update input and reports missing todos", async () => {
  const originalFindByIdAndUpdate = Todo.findByIdAndUpdate;
  let updateCalled = false;
  Todo.findByIdAndUpdate = async () => {
    updateCalled = true;
    return null;
  };

  try {
    const invalidIdResponse = await postForm("/todo/not-an-object-id/update", {
      title: "Valid title",
    });
    assert.equal(invalidIdResponse.status, 400);
    assert.equal(updateCalled, false);

    const emptyTitleResponse = await postForm(`/todo/${todoId}/update`, {
      title: "  ",
    });
    assert.equal(emptyTitleResponse.status, 400);
    assert.equal(updateCalled, false);

    const missingTodoResponse = await postForm(`/todo/${todoId}/update`, {
      title: "Valid title",
    });
    assert.equal(missingTodoResponse.status, 404);
    assert.equal(updateCalled, true);
  } finally {
    Todo.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test("deletes an existing todo and handles invalid or missing IDs", async () => {
  const originalFindByIdAndDelete = Todo.findByIdAndDelete;
  let deleteCalled = false;
  Todo.findByIdAndDelete = async () => {
    deleteCalled = true;
    return { _id: todoId };
  };

  try {
    const invalidIdResponse = await postForm("/todo/not-an-object-id/delete", {});
    assert.equal(invalidIdResponse.status, 400);
    assert.equal(deleteCalled, false);

    const response = await postForm(`/todo/${todoId}/delete`, {});
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), "/");
    assert.equal(deleteCalled, true);

    Todo.findByIdAndDelete = async () => null;
    const missingTodoResponse = await postForm(`/todo/${todoId}/delete`, {});
    assert.equal(missingTodoResponse.status, 404);
  } finally {
    Todo.findByIdAndDelete = originalFindByIdAndDelete;
  }
});

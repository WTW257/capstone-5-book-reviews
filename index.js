import express from "express";
import pg from "pg";
import axios from "axios";

const app = express();
const port = 3000;

// Get current Year for footer (copyright)
const currentYear = new Date().getFullYear();

// Connect to PostgreSQL database - database name and password omitted and will need to be added manually.
const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "",
  password: "",
  port: 5432,
});
db.connect();

app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// Function to fetch books from database, by default sort by review_date, or user selected input (sort by score or newest).
async function getBooks(sortBy) {
  try {
    let orderBy = "review_date DESC";

    if (sortBy === "score") {
      orderBy = "score DESC";
    } else if (sortBy === "oldest") {
      orderBy = "review_date ASC";
    }
    const bookReviewsQuery = await db.query(
      `SELECT id, title, author, isbn, score, TO_CHAR(review_date, 'YYYY-MM-DD') AS review_date FROM book_reviews ORDER BY ${orderBy}`,
    );
    return bookReviewsQuery.rows;
  } catch (err) {
    console.error(err);
  }
}

// Fetch specific book data from database by Id.
async function getBook(id) {
  try {
    const bookReviewQuery = await db.query(
      `SELECT
        id,
        title,
        author,
        isbn,
        score,
        TO_CHAR(review_date, 'YYYY-MM-DD') AS review_date,
        description 
        FROM book_reviews WHERE id = $1`,
      [id],
    );
    return bookReviewQuery.rows[0];
  } catch (err) {
    console.error(err);
  }
}

// Update book data in database.
async function updateBook(id, title, author, score, reviewDate, description) {
  try {
    await db.query(
      `UPDATE book_reviews
   SET title = $1,
       author = $2,
       score = $3,
       review_date = $4,
       description = $5
   WHERE id = $6`,
      [title, author, score, reviewDate, description, id],
    );
  } catch (err) {
    console.error("Update record failed: ", err);
  }
}

// Delete book data from database.
async function deleteBook(id) {
  try {
    await db.query("DELETE FROM book_reviews WHERE id = $1", [id]);
  } catch (err) {
    console.error("Delete record failed: ", err);
  }
}

// Default homepage - fetch books and sort by value.
app.get("/", async (req, res) => {
  const sortBy = req.query.sort;
  const books = await getBooks(sortBy);
  res.render("index.ejs", { year: currentYear, books: books });
});

// Route for the create page
app.get("/create", async (req, res) => {
  res.render("create.ejs", { year: currentYear });
});

// View specific book review, get book data and pass through to view page.
app.get("/view/:id", async (req, res) => {
  const id = req.params.id;

  var book = await getBook(id);
  res.render("view.ejs", { year: currentYear, book: book });
});

// Edit specific book review, fetch book data and pass through to page.
app.get("/edit/:id", async (req, res) => {
  const id = req.params.id;

  var book = await getBook(id);

  res.render("edit.ejs", { year: currentYear, book: book });
});

/* Search route for when user is searching for book on the "create" page 
   and OpenLibrary API returns book entries that is closest to user's search term. */
app.get("/search", async (req, res) => {
  try {
    // Fetch given book search term from search input form and pass it as a query to the OpenLibrary search API.
    const bookTitle = req.query.bookTitle;
    const bookSearchQuery = await axios.get(
      "https://openlibrary.org/search.json",
      {
        params: {
          q: `title:"${bookTitle}" AND language:eng`,
          fields:
            "key,title,author_name,first_publish_year,editions,editions.key,editions.title,editions.language",
          limit: 10,
        },
      },
    );
    // Filter out any entries that either doesnt have an author, publish date, or any english edition.
    const filteredBooks = bookSearchQuery.data.docs
      .filter((book) => {
        return (
          book.author_name?.length > 0 &&
          book.first_publish_year != null &&
          book.editions?.docs?.[0]?.language?.includes("eng")
        );
      })
      .sort((a, b) => {
        // Sort by publish year
        return a.first_publish_year - b.first_publish_year;
      });

    let validBooks = [];
    filteredBooks.forEach((book) => {
      // Iterate through the retrived valid books, and add to output array.
      validBooks.push({
        title: book.editions.docs[0].title,
        author: book.author_name,
        published: book.first_publish_year,
        key: book.editions.docs[0].key,
      });
    });
    res.json(validBooks); // Return as JSON data.
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Book search API unreachable." });
  }
});

app.get("/about", (req, res) => {
  res.render("about.ejs", { year: currentYear });
});

app.post("/add", async (req, res) => {
  // Add new book review to database
  // Fetch inputs from the create form.
  const title = req.body.title;
  const author = req.body.author;
  const isbn = req.body.isbn;
  const score = req.body.score;
  const reviewDate = req.body.reviewDate;
  const description = req.body.description;
  // Add inputs from form data into a new database entry.
  await db.query(
    `INSERT INTO book_reviews (title, author, isbn, score, review_date, description) VALUES ($1, $2, $3, $4, $5, $6)`,
    [title, author, isbn, score, reviewDate, description],
  );
  res.redirect("/");
});

// Route for when user is editing an existing book record in the database.
app.post("/edit/:id", async (req, res) => {
  // Run updateBook function to update database entry.
  await updateBook(
    req.params.id,
    req.body["title"],
    req.body["author"],
    req.body["score"],
    req.body["reviewDate"],
    req.body["description"],
  );

  res.redirect(301, "/");
});

// Route to delete a book record from the database
app.post("/delete/:id", async (req, res) => {
  // Get id and run deleteBook function to delete specified book data from database.
  const id = req.params.id;
  await deleteBook(id);

  res.redirect(301, "/");
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

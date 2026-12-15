/* Adds event listener for the search button of the create form to run the "searchForBooks" function
 to fetch the book details from the OpenLibrary API. */
document
  .getElementById("searchBookForm")
  .addEventListener("submit", searchForBooks);

async function searchForBooks() {
  event.preventDefault(); // Prevent default form submission functionality and run function instead to fetch data.

  // Find the book title to search and the dropdown object to populate with the results.
  const bookTitle = document.getElementById("bookSearch").value;
  const resultsDropdown = document.getElementById("bookSearchResults");

  /* Add event listener to the dropdown to run when the selection has changed
       and update the input fields with the corresponding details retrieved. */
  resultsDropdown.addEventListener("change", async (event) => {
    const selectedOption = event.target.selectedOptions[0]; // Get selected book from dropdown
    // Fetch the values from the selected dropdown item
    const bookKey = selectedOption.value;
    const title = selectedOption.dataset.title;
    const author = selectedOption.dataset.author;

    if (!bookKey) {
      console.error("Error: Invalid selection - Key missing");
      return;
    }

    /* When the user selects an option from the dropdown list, using the OpenLibrary key, 
    fetch the ISBN Number from the OpenLibrary API JSON data. */
    try {
      const bookDetailsQuery = await axios.get(
        `https://openlibrary.org${bookKey}.json`,
      );

      // Check for ISBN 13 number, if not returned - fallback to ISBN 10
      const isbn =
        bookDetailsQuery.data.isbn_13?.[0] ??
        bookDetailsQuery.data.isbn_10?.[0] ??
        null;

      // Set the input fields of the add book form with the retrieved values
      document.getElementById("isbnInput").value = isbn;
      document.getElementById("titleInput").value = title;
      document.getElementById("authorInput").value = author;

      // Show image cover of selected book on the page
      document.getElementById("book-cover-image").src =
        `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
    } catch (err) {
      console.error("Failed to fetch book details from given key:", err);
    }
  });

  // Search the given term and populate the dropdown with the results
  try {
    if (bookTitle.length > 1) {
      /* Run the "/search" route and call the OpenLibrary API search endpoint 
      to get any results similar to the given search term. */
      const bookSearchQuery = await axios.get("/search", {
        params: {
          bookTitle: bookTitle,
        },
      });

      // Get the books - reset the dropdown if its already populated.
      const books = bookSearchQuery.data;

      resultsDropdown.replaceChildren();

      // Create the default option of the dropdown
      const defaultOption = document.createElement("option");
      defaultOption.value = "";
      defaultOption.textContent = "Select a book";
      resultsDropdown.appendChild(defaultOption);

      // Iterate through all the returned books from the search term and populate the dropdown.
      books.forEach((book) => {
        const option = document.createElement("option");

        // Set values for each dropdown item to populate the input fields when selected.
        option.value = book.key;
        option.textContent = `${book.title} - ${book.author} - ${book.published}`;
        option.dataset.title = book.title;
        option.dataset.author = book.author;

        resultsDropdown.appendChild(option);
      });

      // If the search dropdown is hidden, show populated dropdown to the user.
      if (
        document
          .getElementById("search-results-selection")
          .classList.contains("hidden")
      ) {
        document
          .getElementById("search-results-selection")
          .classList.remove("hidden");
      }
    }
  } catch (err) {
    console.error("Search failed: ", err);
  }
}

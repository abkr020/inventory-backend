import {
  neonQuery,
} from "../db/neonPostgresDB.js";

export const getBooks =
  async (
    req,
    res
  ) => {
    try {
      const books =
        await neonQuery(
          `
          SELECT *
          FROM books
          ORDER BY id
          `
        );

      res.json(
        books.rows
      );
    } catch (
      error
    ) {
      console.log(
        error
      );

      res
        .status(
          500
        )
        .json({
          message:
            "Failed to fetch books",
        });
    }
  };
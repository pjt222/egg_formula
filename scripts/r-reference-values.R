stopifnot(file.exists("archive/shiny/eggplotr/R/egg_coords.R")) # run from the project root

# Prints the reference values stored in tests/egg-formula.test.js.
#
# The numbers come from the archived R function itself: this script takes the
# statements of plot_egg() that define x, Term1, Term21, Term22, Term2 and res
# out of archive/shiny/eggplotr/R/egg_coords.R and evaluates them unchanged.
# Nothing of the formula is typed again here.
#
# Usage, from the project root:  Rscript scripts/r-reference-values.R
# Needs base R only; the plotting packages of the archived app are not loaded.

archived_file <- "archive/shiny/eggplotr/R/egg_coords.R"
archived_expressions <- parse(archived_file, keep.source = FALSE)
stopifnot(length(archived_expressions) == 1)

plot_egg_definition <- archived_expressions[[1]]
stopifnot(identical(plot_egg_definition[[2]], as.name("plot_egg")))
plot_egg_body <- as.list(body(eval(plot_egg_definition[[3]])))[-1]

formula_names <- c("x", "Term1", "Term21", "Term22", "Term2", "res")
is_formula_statement <- vapply(plot_egg_body, function(statement) {
  is.call(statement) &&
    identical(statement[[1]], as.name("<-")) &&
    is.name(statement[[2]]) &&
    as.character(statement[[2]]) %in% formula_names
}, logical(1))
formula_statements <- plot_egg_body[is_formula_statement]
stopifnot(identical(
  vapply(formula_statements, function(statement) as.character(statement[[2]]), character(1)),
  formula_names
))

evaluate_archived_formula <- function(L, w, B, DL4, seq01) {
  formula_environment <- new.env(parent = baseenv())
  assign("L", L, envir = formula_environment)
  assign("w", w, envir = formula_environment)
  assign("B", B, envir = formula_environment)
  assign("DL4", DL4, envir = formula_environment)
  assign("seq01", seq01, envir = formula_environment)
  for (statement in formula_statements) eval(statement, envir = formula_environment)
  with(as.list(formula_environment), list(
    x = x,
    term1 = Term1(x),
    term21 = Term21(x),
    term22 = Term22(x),
    y = res
  ))
}

full_precision <- function(value) sprintf("%.17g", value)

parameter_sets <- list(
  list(label = "w above L/2 (the site's defaults until December 2026)", L = 8, w = 7, B = 3.5, DL4 = 5),
  list(label = "site defaults", L = 8, w = 1, B = 6, DL4 = 4.5)
)

cat(R.version.string, "\n", sep = "")
for (parameters in parameter_sets) {
  # seq01 = 0.125 puts the samples on x = -4, -3, ..., 4 for L = 8
  values <- evaluate_archived_formula(
    parameters$L, parameters$w, parameters$B, parameters$DL4, seq01 = 0.125
  )
  cat(sprintf(
    "\n%s: L = %s, w = %s, B = %s, DL4 = %s, seq01 = 0.125\n",
    parameters$label, parameters$L, parameters$w, parameters$B, parameters$DL4
  ))
  cat("Term21 = ", full_precision(values$term21), "\n", sep = "")
  cat("x | Term1(x) | Term22(x) | y(x)\n")
  for (index in seq_along(values$x)) {
    cat(
      full_precision(values$x[index]), " | ",
      full_precision(values$term1[index]), " | ",
      full_precision(values$term22[index]), " | ",
      full_precision(values$y[index]), "\n",
      sep = ""
    )
  }
}

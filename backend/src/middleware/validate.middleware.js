function validate(schema) {
  return (request, response, next) => {
    const result = schema.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({
        error: 'Please correct the submitted fields.',
        details: result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
      })
    }
    request.validatedBody = result.data
    next()
  }
}

module.exports = validate
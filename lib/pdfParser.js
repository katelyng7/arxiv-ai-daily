// CommonJS wrapper for pdf-parse v2
const { PDFParse } = require('pdf-parse');

module.exports = async function parsePdf(buffer) {
  const parser = new PDFParse({ data: buffer });
  const result = await parser.getText();
  return result;
};

const config = require('./metro.config.js');
const {
  VARIANT_INFIX,
  withVariantSiblings,
} = require('./metro.variants.config.js');

module.exports = withVariantSiblings(config, VARIANT_INFIX.fdroid);

import ComponentTypes from '@theme-original/NavbarItem/ComponentTypes';
import ApiDocsButton from '@site/src/components/apidocs/ApiDocsButton';

/** Adds `type: 'custom-apiDocs'` (the "Search API docs" button) to the navbar item types. */
export default {
  ...ComponentTypes,
  'custom-apiDocs': ApiDocsButton,
};

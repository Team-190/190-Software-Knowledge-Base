import ComponentTypes from '@theme-original/NavbarItem/ComponentTypes';
import ApiDocsButton from '@site/src/components/apidocs/ApiDocsButton';
import MentorButton from '@site/src/components/training/mentor/MentorButton';

/** Adds `type: 'custom-apiDocs'` (the "Search API docs" button) and `type: 'custom-mentor'` ("Student progress") to the navbar item types. */
export default {
  ...ComponentTypes,
  'custom-apiDocs': ApiDocsButton,
  'custom-mentor': MentorButton,
};

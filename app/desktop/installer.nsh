; Keep the standard account, destination and finish pages with plain-language instructions.
!macro customWelcomePage
  Caption "Thoughts in Bloom Installer"
  !define MUI_ABORTWARNING_TEXT "Are you sure you want to quit Thoughts in Bloom Installer?"
  !define MUI_DIRECTORYPAGE_TEXT_TOP "Click Install to use the suggested folder. To choose a different folder, click Browse."
  !define MUI_INSTFILESPAGE_FINISHHEADER_SUBTEXT "Thoughts in Bloom is ready to use."
  !define MUI_INSTFILESPAGE_ABORTHEADER_SUBTEXT "The installation could not be completed."
  !define MUI_FINISHPAGE_TITLE "Thoughts in Bloom is ready"
  !define MUI_FINISHPAGE_TEXT "Click Finish to close the installer.$\r$\n$\r$\nYou can open Thoughts in Bloom from the Windows Start menu at any time."
  !define MUI_WELCOMEPAGE_TITLE "Welcome to Thoughts in Bloom"
  !define MUI_WELCOMEPAGE_TEXT "Keep your ideas in a pond of flowering lilies.$\r$\n$\r$\nClick Next to begin. To install the app for yourself, choose Only for me and keep the suggested folder.$\r$\n$\r$\nAlready using the portable app? Your ponds will be here when you open the app with the same Windows account."
  !insertmacro MUI_PAGE_WELCOME
!macroend

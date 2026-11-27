' JacopsPT - crea l'icona sul Desktop (Windows)
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName) & "\app"
Set lnk = sh.CreateShortcut(sh.SpecialFolders("Desktop") & "\JacopsPT.lnk")
lnk.TargetPath = dir & "\JacopsPT.html"
lnk.WorkingDirectory = dir
lnk.IconLocation = dir & "\jacopspt.ico,0"
lnk.Description = "JacopsPT - coaching"
lnk.Save
MsgBox "Icona JacopsPT creata sul Desktop.", 64, "JacopsPT"

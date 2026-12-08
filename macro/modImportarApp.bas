Attribute VB_Name = "modImportarApp"
Option Explicit
' ============================================================
'  Importar monitoreos desde la app "Monitoreo de plagas"
'  Lee los Excel que exporta la app (hoja MIP) y llena cada bloque
'  de la hoja de monitoreo (Hoja1 = RE-BPA-AG 005) buscando el pante
'  por su nombre en la fila 8.
'  Escribe: etapa (fila 9), fecha (fila 10), plantas revisadas y
'  enfermas (filas 12-25 y 27-38), trips en flor (filas 43-45) y las
'  observaciones en el Resumen semanal (Hoja2, columna N).
' ============================================================
Private Const MARCA As String = "MIP-APP"

Public Sub ImportarDesdeApp()
    Dim archivos As Variant, i As Long, wb As Workbook, sh As Worksheet
    Dim informe As String, n As Long
    archivos = Application.GetOpenFilename( _
        FileFilter:="Excel de la app (*.xlsx),*.xlsx", _
        Title:="Seleccione los Excel exportados por la app (puede elegir varios)", _
        MultiSelect:=True)
    If Not IsArray(archivos) Then Exit Sub

    Application.ScreenUpdating = False
    For i = LBound(archivos) To UBound(archivos)
        Set wb = Workbooks.Open(Filename:=archivos(i), ReadOnly:=True, UpdateLinks:=0)
        For Each sh In wb.Worksheets
            If CStr(sh.Range("A1").Value) = MARCA Then
                informe = informe & ImportarHoja(sh) & vbCrLf
                n = n + 1
            End If
        Next sh
        wb.Close SaveChanges:=False
    Next i
    Application.Calculate
    On Error Resume Next
    OcultarVacias                      ' refresca la vista del Resumen semanal (modMIP)
    On Error GoTo 0
    Application.ScreenUpdating = True

    If n = 0 Then
        MsgBox "Los archivos elegidos no tienen hojas exportadas por la app." & vbCrLf & _
               "Use el botón ""Excel de la semana para MIP"" o ""Solo Excel"" de la app.", _
               vbExclamation, "Importar desde la app"
    Else
        MsgBox n & " pante(s) procesados:" & vbCrLf & vbCrLf & informe, _
               vbInformation, "Importar desde la app"
    End If
End Sub

Private Function ImportarHoja(sh As Worksheet) As String
    Dim ws As Worksheet, pante As String, c As Long, r As Long, fila As Long
    Dim j As Long, k As Long, conIncid As Long, sinFila As String
    Dim revisadas As Variant, enfermas As Variant, nombre As String
    Dim conTrips As Boolean, aviso As String

    Set ws = Hoja1
    pante = Trim$(CStr(sh.Range("B2").Value))
    c = ColumnaPante(ws, pante)
    If c = 0 Then
        ImportarHoja = "X  Pante " & pante & ": no está en la fila 8 del formato (no se importó)."
        Exit Function
    End If

    If IsDate(ws.Cells(10, c + 2).Value) And IsDate(sh.Range("B3").Value) Then
        If CDate(ws.Cells(10, c + 2).Value) <> CDate(sh.Range("B3").Value) Then
            aviso = " (reemplazó datos del " & Format$(ws.Cells(10, c + 2).Value, "dd/mm/yyyy") & ")"
        End If
    End If

    ' Encabezado del bloque
    ws.Cells(9, c + 1).Value = sh.Range("B4").Value                  ' Etapa
    ws.Cells(10, c + 2).Value = sh.Range("B3").Value                 ' Fecha de monitoreo
    ws.Cells(10, c + 2).NumberFormat = "dd/mm/yyyy"

    ' Limpia plantas enfermas del bloque antes de escribir
    For r = 12 To 38
        If r <> 26 Then ws.Cells(r, c + 2).MergeArea.ClearContents
    Next r

    ' Plagas y enfermedades
    r = 14
    Do While Len(Trim$(CStr(sh.Cells(r, 2).Value))) > 0
        nombre = CStr(sh.Cells(r, 2).Value)
        revisadas = sh.Cells(r, 3).Value
        enfermas = sh.Cells(r, 4).Value
        fila = 0
        If IsNumeric(sh.Cells(r, 1).Value) And Len(CStr(sh.Cells(r, 1).Value)) > 0 Then
            fila = CLng(sh.Cells(r, 1).Value)
        Else
            fila = FilaPorNombre(ws, nombre)
        End If
        If fila >= 12 And fila <= 38 And fila <> 26 Then
            ws.Cells(fila, c).Value = revisadas
            ws.Cells(fila, c + 2).Value = enfermas
            If IsNumeric(enfermas) Then
                If enfermas > 0 Then conIncid = conIncid + 1
            End If
        ElseIf IsNumeric(enfermas) Then
            If enfermas > 0 Then sinFila = sinFila & IIf(Len(sinFila) > 0, ", ", "") & nombre & " (" & enfermas & ")"
        End If
        r = r + 1
    Loop

    ' Trips en flor: 5 plantas x 3 flores
    conTrips = (LCase$(Left$(CStr(sh.Range("B11").Value), 1)) = "s")
    For j = 0 To 2
        For k = 0 To 4
            If conTrips Then
                ws.Cells(43 + j, c + k).Value = sh.Cells(14 + j, 8 + k).Value
            Else
                ws.Cells(43 + j, c + k).ClearContents
            End If
        Next k
    Next j

    ' Observaciones en el Resumen semanal
    If Len(Trim$(CStr(sh.Range("B10").Value))) > 0 Then
        EscribirObservacion pante, CStr(sh.Range("B10").Value)
    End If

    ImportarHoja = "OK  Pante " & pante & " - " & Format$(sh.Range("B3").Value, "dd/mm/yyyy") & _
                   " - " & sh.Range("B4").Value & ": " & conIncid & " plaga(s) con incidencia" & _
                   IIf(conTrips, ", trips en flor", "") & aviso
    If Len(sinFila) > 0 Then
        ImportarHoja = ImportarHoja & vbCrLf & "     Sin fila en el formato: " & sinFila
    End If
End Function

' Busca la columna inicial del bloque cuyo nombre (fila 8) coincide con el pante
Private Function ColumnaPante(ws As Worksheet, ByVal pante As String) As Long
    Dim cols As Variant, k As Long, c As Long
    cols = Array("D", "I", "N", "S", "X", "AC", "AS", "AX", "BC", "BH", "BM", "BR")
    For k = LBound(cols) To UBound(cols)
        c = ws.Range(cols(k) & "1").Column
        If Normalizar(ws.Cells(8, c).Value) = Normalizar(pante) And Len(Normalizar(pante)) > 0 Then
            ColumnaPante = c
            Exit Function
        End If
    Next k
End Function

' Para plagas agregadas en la app: busca el mismo nombre en la columna B
Private Function FilaPorNombre(ws As Worksheet, ByVal nombre As String) As Long
    Dim r As Long
    For r = 12 To 38
        If r <> 26 Then
            If Normalizar(ws.Cells(r, 2).Value) = Normalizar(nombre) Then
                FilaPorNombre = r
                Exit Function
            End If
        End If
    Next r
End Function

Private Sub EscribirObservacion(ByVal pante As String, ByVal texto As String)
    Dim ws As Worksheet, r As Long, ultima As Long, d1 As Long
    Set ws = Hoja2
    Application.Calculate
    ultima = ws.Cells(ws.Rows.Count, "Z").End(xlUp).Row
    For r = 7 To ultima
        If ws.Cells(r, "Z").Value = "HDR" Then
            d1 = r + 2
            If Not IsError(ws.Cells(d1, "B").Value) Then
                If Normalizar(ws.Cells(d1, "B").Value) = Normalizar(pante) Then
                    ws.Cells(d1, "N").MergeArea.Cells(1, 1).Value = texto
                    Exit Sub
                End If
            End If
        End If
    Next r
End Sub

Private Function Normalizar(ByVal v As Variant) As String
    Dim s As String
    If IsError(v) Then Exit Function
    s = UCase$(Trim$(CStr(v)))
    s = Replace(s, " ", "")
    s = Replace(s, vbLf, "")
    s = Replace(s, ".", "")
    s = Replace(s, "-", "")
    Normalizar = s
End Function

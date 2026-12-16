import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomUUID } from 'crypto';

const WINDOWS_RAW_PRINT_SCRIPT = `
$ErrorActionPreference = 'Stop'
$printerName = $env:NAFID_RAW_PRINTER
$filePath = $env:NAFID_RAW_FILE
if (-not $filePath -or -not (Test-Path -LiteralPath $filePath)) {
  throw "Raw spool payload file not found."
}
if ([string]::IsNullOrWhiteSpace($printerName) -or $printerName -eq 'default') {
  Add-Type -AssemblyName System.Drawing
  $ps = New-Object System.Drawing.Printing.PrinterSettings
  $printerName = $ps.PrinterName
  if ([string]::IsNullOrWhiteSpace($printerName)) {
    throw "No default Windows printer configured."
  }
}

$cs = @"
using System;
using System.IO;
using System.Runtime.InteropServices;

public class NafidRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
  }

  [DllImport("winspool.Drv", EntryPoint="OpenPrinterA", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);

  [DllImport("winspool.Drv", EntryPoint="ClosePrinter", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool ClosePrinter(IntPtr hPrinter);

  [DllImport("winspool.Drv", EntryPoint="StartDocPrinterA", SetLastError=true, CharSet=CharSet.Ansi, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

  [DllImport("winspool.Drv", EntryPoint="EndDocPrinter", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);

  [DllImport("winspool.Drv", EntryPoint="StartPagePrinter", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.Drv", EntryPoint="EndPagePrinter", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.Drv", EntryPoint="WritePrinter", SetLastError=true, ExactSpelling=true, CallingConvention=CallingConvention.StdCall)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

  public static void SendFile(string printerName, string filePath) {
    byte[] bytes = File.ReadAllBytes(filePath);
    IntPtr hPrinter = IntPtr.Zero;
    if (!OpenPrinter(printerName.Normalize(), out hPrinter, IntPtr.Zero)) {
      throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "OpenPrinter failed for '" + printerName + "'");
    }
    try {
      DOCINFOA di = new DOCINFOA();
      di.pDocName = "Nafid POS Raw Bill";
      di.pDataType = "RAW";
      if (!StartDocPrinter(hPrinter, 1, di)) {
        throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "StartDocPrinter failed");
      }
      try {
        if (!StartPagePrinter(hPrinter)) {
          throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "StartPagePrinter failed");
        }
        try {
          IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
          try {
            Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);
            int dwWritten = 0;
            if (!WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out dwWritten) || dwWritten != bytes.Length) {
              throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "WritePrinter failed");
            }
          } finally {
            Marshal.FreeCoTaskMem(pUnmanagedBytes);
          }
        } finally {
          EndPagePrinter(hPrinter);
        }
      } finally {
        EndDocPrinter(hPrinter);
      }
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
"@

Add-Type -TypeDefinition $cs -Language CSharp
[NafidRawPrinter]::SendFile($printerName, $filePath)
`;

/**
 * Sends a raw binary buffer (ESC/P or ESC/POS) directly to an OS printer queue
 * bypassing graphical GDI/Chromium rasterization.
 */
export async function sendRawToPrinter(deviceName: string | undefined, data: Buffer): Promise<void> {
  const tempFile = path.join(os.tmpdir(), `nafid-raw-${randomUUID()}.bin`);
  fs.writeFileSync(tempFile, data);

  try {
    if (process.platform === 'win32') {
      await new Promise<void>((resolve, reject) => {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_RAW_PRINT_SCRIPT],
          {
            timeout: 20000,
            env: {
              ...process.env,
              NAFID_RAW_PRINTER: deviceName && deviceName.trim() ? deviceName.trim() : 'default',
              NAFID_RAW_FILE: tempFile,
            },
          },
          (error, _stdout, stderr) => {
            if (error) {
              const detail = (stderr || error.message || 'Windows raw spooler failed').trim();
              reject(new Error(`Raw spooler error (${deviceName || 'Default'}): ${detail}`));
              return;
            }
            resolve();
          }
        );
      });
      return;
    }

    // macOS / Linux CUPS raw queue
    const args: string[] = [];
    if (deviceName && deviceName.trim() && deviceName.trim().toLowerCase() !== 'default') {
      args.push('-d', deviceName.trim());
    }
    args.push('-o', 'raw', tempFile);

    await new Promise<void>((resolve, reject) => {
      execFile('lp', args, { timeout: 20000 }, (error, _stdout, stderr) => {
        if (error) {
          reject(new Error(`CUPS raw print error (${deviceName || 'Default'}): ${(stderr || error.message).trim()}`));
          return;
        }
        resolve();
      });
    });
  } finally {
    try {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch {
      /* ignore temp cleanup errors */
    }
  }
}

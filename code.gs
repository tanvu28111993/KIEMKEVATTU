
// --- CẤU HÌNH ---
var ID_SHEET_DANG_NHAP = "1PeiDb_-iHm9Vr3E49NyYH1S5apuuQKdwB9HGRS3DUfk"; // Updated Login Sheet
var ID_SHEET_KHO = "1DSg_2nJoPkAfudCy4QnHBEbvKhwHm-j6Cd9CK_cwfkg";
var ID_SHEET_DANHMUC = "1mn8QLCcgmCUKKckGXIyRcghDnPPtBAgjuGsVLJaDTF4"; 
var ID_SHEET_KIEMKE = "1zMacxcKnAAeSnIBUU3RrhreRUEEoXmvfTjvkCEjlX9o"; // New Sheet Kiem Ke

// --- CACHE CONFIG ---
var CACHE_EXPIRATION_SEC = 300; 
var CACHE_KEY_PREFIX = "INVENTORY_CHUNK_";
var CACHE_META_KEY = "INVENTORY_META";

// Helper để parse params từ Event
function getParams(e) {
  var params = e.parameter || {};
  if (e.postData && e.postData.contents) {
    try {
      var jsonBody = JSON.parse(e.postData.contents);
      for (var key in jsonBody) {
        params[key] = jsonBody[key];
      }
    } catch (err) {}
  }
  return params;
}

function doGet(e) {
  try {
    var params = getParams(e);
    return routeRequest(params);
  } catch (err) {
    return responseJSON({ error: "Global Error: " + err.message });
  }
}

function doPost(e) {
  try {
    var params = getParams(e);
    var action = params.action;

    // --- OPTIMIZATION: SEPARATE READ/WRITE LOGIC (CQRS) ---
    if (action === 'batch') {
        var lock = LockService.getScriptLock();
        try {
          lock.waitLock(30000);
          return handleBatch(params);
        } catch (e) {
          return responseJSON({ success: false, message: "Server Busy. Try again later." });
        } finally {
          lock.releaseLock();
        }
    }

    return routeRequest(params);
  } catch (err) {
    return responseJSON({ error: "Global Error: " + err.message });
  }
}

// Router điều hướng request
function routeRequest(params) {
  var action = params.action ? String(params.action).trim() : "";
  
  if (action == 'login') return handleLogin(params);
  if (action == 'getInventory') return handleGetInventory(params);
  if (action == 'getKiemKe') return handleGetKiemKe(params);
  if (action == 'getHistory') return handleGetHistory(params); 
  if (action == 'getMetaData') return handleGetMetaData(); 
  if (action == 'updateMetaData') return handleUpdateMetaData(params);
  
  return responseJSON({ error: "Invalid action: " + action });
}

function handleGetMetaData() {
  try {
    var ss = SpreadsheetApp.openById(ID_SHEET_DANHMUC);
    
    var readSheet = function(sheetName, numCols) {
      var sheet = ss.getSheetByName(sheetName);
      
      // Fallback: Case-insensitive and space-insensitive search
      if (!sheet) {
          var sheets = ss.getSheets();
          for (var i = 0; i < sheets.length; i++) {
              var name = sheets[i].getName();
              // Normalize: Remove spaces, uppercase
              if (name.toUpperCase().replace(/\s/g, '') === sheetName.toUpperCase().replace(/\s/g, '')) {
                  sheet = sheets[i];
                  break;
              }
          }
      }

      if (!sheet) return [];
      var lastRow = sheet.getLastRow();
      if (lastRow < 2) return []; 
      var data = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
      return data.filter(function(row) { return row[0] && String(row[0]).trim() !== ""; });
    };

    // Debug: List all sheet names
    var allSheetNames = ss.getSheets().map(function(s) { return s.getName(); });

    var data = {
      loaiNhap: readSheet("LOAINHAP", 2),
      kienGiay: readSheet("KIENGIAY", 2),
      loaiGiay: readSheet("GIAY", 2),
      loaiVt: readSheet("LOAIVT", 2), 
      ncc: readSheet("NCC2", 3), 
      nsx: readSheet("NSX", 1),
      debugSheets: allSheetNames // Return list of sheets for debugging
    };

    return responseJSON({ success: true, data: data });
  } catch (err) {
    return responseJSON({ success: false, message: err.message, data: {} });
  }
}

// Hàm xử lý Thêm/Xóa/Sửa Metadata
function handleUpdateMetaData(params) {
    var lock = LockService.getScriptLock();
    try {
        lock.waitLock(30000);
        
        var category = params.category; 
        var operation = params.operation; // 'ADD', 'DELETE', 'UPDATE'
        var value = params.value;         // Giá trị mới (hoặc giá trị để xóa)
        var oldValue = params.oldValue;   // Giá trị cũ (dùng để tìm dòng khi UPDATE)
        var code = params.code || ""; 
        var extra = params.extra || ""; 

        if (!category || !operation || !value) {
            return responseJSON({ success: false, message: "Missing required params" });
        }

        var ss = SpreadsheetApp.openById(ID_SHEET_DANHMUC);
        var sheetName = "";
        var numCols = 1;

        // Map category key to Sheet Name
        switch (category) {
            case 'loaiNhap': sheetName = "LOAINHAP"; numCols = 2; break;
            case 'kienGiay': sheetName = "KIENGIAY"; numCols = 2; break;
            case 'loaiGiay': sheetName = "GIAY"; numCols = 2; break;
            case 'loaiVt': sheetName = "LOAIVT"; numCols = 2; break;
            case 'ncc': sheetName = "NCC2"; numCols = 3; break; 
            case 'nsx': sheetName = "NSX"; numCols = 1; break;
            default: return responseJSON({ success: false, message: "Invalid category" });
        }

        var sheet = ss.getSheetByName(sheetName);
        if (!sheet) return responseJSON({ success: false, message: "Sheet not found: " + sheetName });

        if (operation === 'ADD') {
            if (numCols === 3) {
                 sheet.appendRow([value, code, extra]);
            } else if (numCols === 2) {
                sheet.appendRow([value, code]);
            } else {
                sheet.appendRow([value]);
            }
        } else if (operation === 'DELETE') {
            var lastRow = sheet.getLastRow();
            if (lastRow >= 2) {
                var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
                var rowToDelete = -1;
                for (var i = 0; i < data.length; i++) {
                    if (String(data[i][0]) === String(value)) {
                        rowToDelete = i + 2; 
                        break;
                    }
                }
                if (rowToDelete !== -1) {
                    sheet.deleteRow(rowToDelete);
                } else {
                    return responseJSON({ success: false, message: "Item not found" });
                }
            }
        } else if (operation === 'UPDATE') {
             // Tìm dòng có cột 1 bằng oldValue
             var targetValue = oldValue || value; // Fallback
             var lastRow = sheet.getLastRow();
             if (lastRow >= 2) {
                var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
                var rowToUpdate = -1;
                for (var i = 0; i < data.length; i++) {
                    if (String(data[i][0]) === String(targetValue)) {
                        rowToUpdate = i + 2;
                        break;
                    }
                }
                
                if (rowToUpdate !== -1) {
                    // Cập nhật dữ liệu
                    if (numCols === 3) {
                        sheet.getRange(rowToUpdate, 1, 1, 3).setValues([[value, code, extra]]);
                    } else if (numCols === 2) {
                        sheet.getRange(rowToUpdate, 1, 1, 2).setValues([[value, code]]);
                    } else {
                        sheet.getRange(rowToUpdate, 1, 1, 1).setValues([[value]]);
                    }
                } else {
                    return responseJSON({ success: false, message: "Item not found to update" });
                }
             }
        }

        return responseJSON({ success: true });

    } catch (e) {
        return responseJSON({ success: false, message: e.message });
    } finally {
        lock.releaseLock();
    }
}

function handleBatch(params) {
  var commands = params.commands;
  if (!commands || !Array.isArray(commands)) {
    return responseJSON({ success: false, message: "Invalid batch data" });
  }

  var results = [];
  var ssKho = SpreadsheetApp.openById(ID_SHEET_KHO);
  var sheetKho = ssKho.getSheetByName("KHO");

  // Helper to convert item to row data (maintaining column structure)
  var convertItemToRow = function(item) {
    return [
        item.sku,                       
        item.purpose || "",             
        item.packetCode || "",          
        item.paperType || "",           
        item.gsm || "",                 
        item.supplier || "",            
        item.manufacturer || "",        
        item.importDate || "",          
        item.productionDate || "",      
        Number(item.length) || 0,       
        Number(item.width) || 0,        
        Number(item.weight) || 0,       
        Number(item.quantity) || 0,     
        item.orderCustomer || "",       
        item.materialCode || "",        
        item.location || "",            
        "", // PendingOut (Removed feature, keeping placeholder for column alignment)
        item.importer || "",            
        item.lastUpdated || ""          
    ];
  };

  commands.forEach(function(cmd) {
    try {
      if (cmd.type === 'IMPORT') {
         var item = cmd.payload;
         if (!item || !item.sku) {
             results.push({ id: cmd.id, success: false, message: "Missing SKU in payload" });
             return;
         }
         var rowData = convertItemToRow(item);
         sheetKho.appendRow(rowData);
         results.push({ id: cmd.id, success: true });

      } else if (cmd.type === 'IMPORT_BATCH') {
         var items = cmd.payload;
         if (!items || !Array.isArray(items) || items.length === 0) {
            results.push({ id: cmd.id, success: false, message: "Invalid batch payload" });
            return;
         }
         var rowsToAdd = items.map(convertItemToRow);
         if (rowsToAdd.length > 0) {
            var lastRow = sheetKho.getLastRow();
            sheetKho.getRange(lastRow + 1, 1, rowsToAdd.length, 19).setValues(rowsToAdd);
         }
         results.push({ id: cmd.id, success: true });

      } else if (cmd.type === 'UPDATE') {
         var item = cmd.payload;
         if (!item || !item.sku) {
             results.push({ id: cmd.id, success: false, message: "Missing SKU" });
             return;
         }
         var textFinder = sheetKho.getRange("A:A").createTextFinder(item.sku).matchEntireCell(true);
         var foundRange = textFinder.findNext();
         if (foundRange) {
             var row = foundRange.getRow();
             var rowData = convertItemToRow(item);
             sheetKho.getRange(row, 1, 1, 19).setValues([rowData]);
             results.push({ id: cmd.id, success: true });
         } else {
             results.push({ id: cmd.id, success: false, message: "SKU not found: " + item.sku });
         }

      } else if (cmd.type === 'INVENTORY_BATCH_UPDATE') {
         var items = cmd.payload;
         if (!items || !Array.isArray(items) || items.length === 0) {
            results.push({ id: cmd.id, success: false, message: "Invalid batch payload" });
            return;
         }

         var errors = [];
         // Fetch all SKUs in KHO to find rows to update
         var lastRow = sheetKho.getLastRow();
         var existingData = lastRow >= 2 ? sheetKho.getRange(2, 1, lastRow - 1, 1).getValues() : [];
         var skuRowMap = {};
         for (var i = 0; i < existingData.length; i++) {
             skuRowMap[String(existingData[i][0])] = i + 2;
         }

         items.forEach(function(item) {
             if (!item || !item.sku) {
                 errors.push("Missing SKU");
                 return;
             }
             var rowData = convertItemToRow(item);
             var rowToUpdate = skuRowMap[item.sku];
             
             if (rowToUpdate) {
                 // Update existing row
                 sheetKho.getRange(rowToUpdate, 1, 1, 19).setValues([rowData]);
             } else {
                 // Append new row
                 sheetKho.appendRow(rowData);
             }
         });

         if (errors.length > 0) {
             results.push({ id: cmd.id, success: false, message: errors.join('; ') });
         } else {
             results.push({ id: cmd.id, success: true });
         }

      } else if (cmd.type === 'STOCKCHECK_BATCH_UPDATE') {
         var items = cmd.payload;
         if (!items || !Array.isArray(items) || items.length === 0) {
            results.push({ id: cmd.id, success: false, message: "Invalid batch payload" });
            return;
         }

         var errors = [];
         var ssKiemKe = SpreadsheetApp.openById(ID_SHEET_KIEMKE);
         var sheetKiemKe = ssKiemKe.getSheetByName("KIEMKE");
         if (!sheetKiemKe) {
             results.push({ id: cmd.id, success: false, message: "Sheet KIEMKE not found" });
             return;
         }

         // Fetch all SKUs in KIEMKE to find rows to update
         var lastRow = sheetKiemKe.getLastRow();
         var existingData = lastRow >= 2 ? sheetKiemKe.getRange(2, 1, lastRow - 1, 1).getValues() : [];
         var skuRowMap = {};
         for (var i = 0; i < existingData.length; i++) {
             skuRowMap[String(existingData[i][0])] = i + 2;
         }

         items.forEach(function(item) {
             if (!item || !item.sku) {
                 errors.push("Missing SKU");
                 return;
             }
             var rowData = convertItemToRow(item);
             var rowToUpdate = skuRowMap[item.sku];
             
             if (rowToUpdate) {
                 // Update existing row
                 sheetKiemKe.getRange(rowToUpdate, 1, 1, 19).setValues([rowData]);
             } else {
                 // Append new row
                 sheetKiemKe.appendRow(rowData);
             }
         });

         if (errors.length > 0) {
             results.push({ id: cmd.id, success: false, message: errors.join('; ') });
         } else {
             results.push({ id: cmd.id, success: true });
         }

      } else if (cmd.type === 'STOCKCHECK_BATCH_DELETE') {
         var skusToDelete = cmd.payload;
         if (!skusToDelete || !Array.isArray(skusToDelete) || skusToDelete.length === 0) {
            results.push({ id: cmd.id, success: false, message: "Invalid batch payload" });
            return;
         }

         var ssKiemKe = SpreadsheetApp.openById(ID_SHEET_KIEMKE);
         var sheetKiemKe = ssKiemKe.getSheetByName("KIEMKE");
         if (!sheetKiemKe) {
             results.push({ id: cmd.id, success: false, message: "Sheet KIEMKE not found" });
             return;
         }

         var lastRow = sheetKiemKe.getLastRow();
         if (lastRow >= 2) {
             var existingData = sheetKiemKe.getRange(2, 1, lastRow - 1, 1).getValues();
             var rowsToDelete = [];
             
             // Find all rows to delete (in reverse order to avoid shifting issues)
             for (var i = existingData.length - 1; i >= 0; i--) {
                 if (skusToDelete.indexOf(String(existingData[i][0])) !== -1) {
                     rowsToDelete.push(i + 2);
                 }
             }
             
             // Delete rows
             rowsToDelete.forEach(function(rowNum) {
                 sheetKiemKe.deleteRow(rowNum);
             });
         }
         
         results.push({ id: cmd.id, success: true });

      } else if (cmd.type === 'METADATA_BATCH') {
           var operations = cmd.payload;
           if (!operations || !Array.isArray(operations)) {
               results.push({ id: cmd.id, success: false, message: "Invalid payload" });
           } else {
               var errors = [];
               var ssDanhMuc = SpreadsheetApp.openById(ID_SHEET_DANHMUC);
               
               operations.forEach(function(op) {
                   try {
                       var category = op.category; 
                       var operation = op.operation; 
                       var value = op.value;         
                       var oldValue = op.oldValue;   
                       var code = op.code || ""; 
                       var extra = op.extra || ""; 

                       if (!category || !operation || !value) {
                           errors.push("Missing params for " + value);
                           return;
                       }

                       var sheetName = "";
                       var numCols = 1;

                       switch (category) {
                           case 'loaiNhap': sheetName = "LOAINHAP"; numCols = 2; break;
                           case 'kienGiay': sheetName = "KIENGIAY"; numCols = 2; break;
                           case 'loaiGiay': sheetName = "GIAY"; numCols = 2; break;
                           case 'loaiVt': sheetName = "LOAIVT"; numCols = 2; break;
                           case 'ncc': sheetName = "NCC2"; numCols = 3; break; 
                           case 'nsx': sheetName = "NSX"; numCols = 1; break;
                           default: 
                               errors.push("Invalid category: " + category);
                               return;
                       }

                       var sheet = ssDanhMuc.getSheetByName(sheetName);
                       // Fallback search
                       if (!sheet) {
                          var sheets = ssDanhMuc.getSheets();
                          for (var i = 0; i < sheets.length; i++) {
                              if (sheets[i].getName().toUpperCase().replace(/\s/g, '') === sheetName.toUpperCase().replace(/\s/g, '')) {
                                  sheet = sheets[i];
                                  break;
                              }
                          }
                       }

                       if (!sheet) {
                           errors.push("Sheet not found: " + sheetName);
                           return;
                       }

                       if (operation === 'ADD') {
                           if (numCols === 3) {
                                sheet.appendRow([value, code, extra]);
                           } else if (numCols === 2) {
                               sheet.appendRow([value, code]);
                           } else {
                               sheet.appendRow([value]);
                           }
                       } else if (operation === 'UPDATE') {
                            var targetValue = oldValue || value; 
                            var lastRow = sheet.getLastRow();
                            if (lastRow >= 2) {
                                var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
                                var rowToUpdate = -1;
                                for (var i = 0; i < data.length; i++) {
                                    if (String(data[i][0]) === String(targetValue)) {
                                        rowToUpdate = i + 2;
                                        break;
                                    }
                                }
                                
                                if (rowToUpdate !== -1) {
                                    if (numCols === 3) {
                                        sheet.getRange(rowToUpdate, 1, 1, 3).setValues([[value, code, extra]]);
                                    } else if (numCols === 2) {
                                        sheet.getRange(rowToUpdate, 1, 1, 2).setValues([[value, code]]);
                                    } else {
                                        sheet.getRange(rowToUpdate, 1, 1, 1).setValues([[value]]);
                                    }
                                } else {
                                    errors.push("Item not found to update: " + targetValue);
                                }
                            }
                       }
                   } catch(e) {
                       errors.push("Op error: " + e.message);
                   }
               });
               
               if (errors.length > 0) {
                   results.push({ id: cmd.id, success: false, message: errors.join('; ') });
               } else {
                   results.push({ id: cmd.id, success: true });
               }
           }

      } else {
         results.push({ id: cmd.id, success: true, message: "No-op or Unsupported in this version" });
      }
    } catch (err) {
      results.push({ id: cmd.id, success: false, error: err.message });
    }
  });

  SpreadsheetApp.flush();
  return responseJSON({ success: true, results: results });
}



function handleLogin(params) {
  var username = params.username;
  var password = params.password;
  
  if (!username || !password) return responseJSON({ success: false, message: "Thiếu thông tin" });

  var cache = CacheService.getScriptCache();
  var cachedUsers = cache.get("USER_LIST");
  var data;

  if (cachedUsers) {
    try {
      data = JSON.parse(cachedUsers);
    } catch (e) {
      data = null;
    }
  }

  if (!data) {
    var ss = SpreadsheetApp.openById(ID_SHEET_DANG_NHAP);
    var sheet = ss.getSheetByName("DN"); // Assuming the sheet name is still "DN" or default
    if (!sheet) sheet = ss.getSheets()[0]; // Fallback to first sheet if DN not found

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return responseJSON({ success: false, message: "Lỗi hệ thống hoặc chưa có dữ liệu user" });
    
    data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    // Cache for 6 hours (21600 seconds)
    cache.put("USER_LIST", JSON.stringify(data), 21600);
  }
  
  for (var i = 0; i < data.length; i++) {
    // Basic auth check
    if (String(data[i][0]) == username && String(data[i][1]) == password) {
      return responseJSON({ success: true, user: { username: username } });
    }
  }
  return responseJSON({ success: false, message: "Sai tài khoản/mật khẩu" });
}



function handleGetInventory(params) {
  var ss = SpreadsheetApp.openById(ID_SHEET_KHO);
  var sheet = ss.getSheetByName("KHO");
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return responseJSON({ data: [], serverTimestamp: Date.now() });
  var rawData = sheet.getRange(2, 1, lastRow - 1, 19).getValues();

  var lastClientTime = Number(params.lastUpdated) || 0;
  var optimizedData = [];
  var len = rawData.length;
  var maxTimestamp = 0; 

  for (var i = 0; i < len; i++) {
    var row = rawData[i];
    if (!row[0]) continue; 
    var rowTime = 0;
    var lastUpdatedVal = row[18];
    if (typeof lastUpdatedVal === 'string' && lastUpdatedVal.includes('T')) {
        rowTime = new Date(lastUpdatedVal).getTime();
    } else if (lastUpdatedVal instanceof Date) {
        rowTime = lastUpdatedVal.getTime();
    } else if (typeof lastUpdatedVal === 'string' && lastUpdatedVal.trim() !== "") {
        rowTime = new Date(lastUpdatedVal).getTime();
    }
    if (!isNaN(rowTime) && rowTime > maxTimestamp) maxTimestamp = rowTime;

    if (rowTime > lastClientTime) {
      optimizedData.push([
        String(row[0]), String(row[1]), String(row[2]), String(row[3]), String(row[4] || ""),
        String(row[5]), String(row[6]), row[7], row[8], Number(row[9]) || 0,
        Number(row[10]) || 0, Number(row[11]) || 0, Number(row[12]) || 0, String(row[13]),
        String(row[14]), String(row[15]), String(row[16] || ""), String(row[17]), row[18]
      ]);
    }
  }
  if (maxTimestamp === 0) maxTimestamp = Date.now();
  return responseJSON({
    serverTimestamp: maxTimestamp,
    data: optimizedData
  });
}

function handleGetKiemKe(params) {
  try {
    var ss = SpreadsheetApp.openById(ID_SHEET_KIEMKE);
    var sheet = ss.getSheetByName("KIEMKE");
    if (!sheet) return responseJSON({ success: true, data: [] });

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return responseJSON({ success: true, data: [] });

    // Read columns A to S (19 columns), same structure as KHO
    var rawData = sheet.getRange(2, 1, lastRow - 1, 19).getValues();
    var optimizedData = [];
    var len = rawData.length;

    for (var i = 0; i < len; i++) {
      var row = rawData[i];
      if (!row[0]) continue; 
      
      optimizedData.push([
        String(row[0]), String(row[1]), String(row[2]), String(row[3]), String(row[4] || ""),
        String(row[5]), String(row[6]), row[7], row[8], Number(row[9]) || 0,
        Number(row[10]) || 0, Number(row[11]) || 0, Number(row[12]) || 0, String(row[13]),
        String(row[14]), String(row[15]), String(row[16] || ""), String(row[17]), row[18]
      ]);
    }

    return responseJSON({
      success: true,
      data: optimizedData
    });
  } catch (e) {
    return responseJSON({ success: false, message: e.message });
  }
}



function responseJSON(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

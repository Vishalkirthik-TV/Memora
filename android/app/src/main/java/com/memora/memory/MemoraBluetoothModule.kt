package com.memora.memory

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.Collections

class MemoraBluetoothModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "MemoraBluetooth"
    const val EVENT_STATE_CHANGED = "MemoraBluetoothStateChanged"
  }

  private val aclConnected = Collections.synchronizedSet(mutableSetOf<String>())
  private var receiverRegistered = false

  private val bluetoothReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      val action = intent?.action ?: return
      when (action) {
        BluetoothDevice.ACTION_ACL_CONNECTED -> {
          val device = getParcelableDevice(intent)
          device?.address?.let { aclConnected.add(it) }
          emitStateChanged()
        }
        BluetoothDevice.ACTION_ACL_DISCONNECTED -> {
          val device = getParcelableDevice(intent)
          device?.address?.let { aclConnected.remove(it) }
          emitStateChanged()
        }
        BluetoothAdapter.ACTION_STATE_CHANGED -> {
          val state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)
          if (state == BluetoothAdapter.STATE_OFF || state == BluetoothAdapter.STATE_TURNING_OFF) {
            aclConnected.clear()
          }
          emitStateChanged()
        }
      }
    }
  }

  override fun getName(): String = NAME

  override fun initialize() {
    super.initialize()
    if (receiverRegistered) return
    val filter = IntentFilter().apply {
      addAction(BluetoothDevice.ACTION_ACL_CONNECTED)
      addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED)
      addAction(BluetoothAdapter.ACTION_STATE_CHANGED)
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        reactContext.registerReceiver(bluetoothReceiver, filter, Context.RECEIVER_EXPORTED)
      } else {
        @Suppress("DEPRECATION")
        reactContext.registerReceiver(bluetoothReceiver, filter)
      }
      receiverRegistered = true
    } catch (_: Exception) {
      receiverRegistered = false
    }
  }

  override fun invalidate() {
    super.invalidate()
    if (receiverRegistered) {
      try {
        reactContext.unregisterReceiver(bluetoothReceiver)
      } catch (_: Exception) {
      }
      receiverRegistered = false
    }
    aclConnected.clear()
  }

  private fun getParcelableDevice(intent: Intent): BluetoothDevice? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
    }
  }

  private fun hasConnectPermission(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      ContextCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.BLUETOOTH_CONNECT
      ) == PackageManager.PERMISSION_GRANTED
    } else {
      true
    }
  }

  private fun emitStateChanged() {
    if (!reactContext.hasActiveReactInstance()) return
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_STATE_CHANGED, null)
    } catch (_: Exception) {
    }
  }

  private fun isDeviceConnectedReflective(device: BluetoothDevice): Boolean {
    return try {
      val method = device.javaClass.getMethod("isConnected")
      (method.invoke(device) as? Boolean) == true
    } catch (_: Exception) {
      false
    }
  }

  @SuppressLint("MissingPermission")
  private fun getConnectedGattAddresses(manager: BluetoothManager): Set<String> {
    val result = mutableSetOf<String>()
    try {
      for (dev in manager.getConnectedDevices(BluetoothProfile.GATT)) {
        dev.address?.let { result.add(it) }
      }
    } catch (_: Exception) {
    }
    try {
      for (dev in manager.getConnectedDevices(BluetoothProfile.GATT_SERVER)) {
        dev.address?.let { result.add(it) }
      }
    } catch (_: Exception) {
    }
    return result
  }

  @SuppressLint("MissingPermission")
  @ReactMethod
  fun getPairedDevices(promise: Promise) {
    if (!hasConnectPermission()) {
      promise.reject("PERMISSION_DENIED", "Bluetooth permission is required to read paired devices.")
      return
    }

    val manager = reactContext.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    val adapter = manager?.adapter
    if (adapter == null) {
      val payload = Arguments.createMap().apply {
        putBoolean("supported", false)
        putBoolean("enabled", false)
        putArray("devices", Arguments.createArray())
      }
      promise.resolve(payload)
      return
    }

    val enabled = adapter.isEnabled
    val devicesArray = Arguments.createArray()

    if (enabled) {
      val gattConnected = getConnectedGattAddresses(manager)
      val bonded = try {
        adapter.bondedDevices ?: emptySet()
      } catch (_: SecurityException) {
        emptySet()
      }

      val sorted = bonded.sortedBy { (it.name ?: it.address ?: "").lowercase() }
      for (device in sorted) {
        val address = device.address ?: continue
        val name = try {
          device.name?.takeIf { it.isNotBlank() } ?: address
        } catch (_: SecurityException) {
          address
        }
        val connected = aclConnected.contains(address) ||
          gattConnected.contains(address) ||
          isDeviceConnectedReflective(device)

        val item = Arguments.createMap().apply {
          putString("id", address)
          putString("name", name)
          putBoolean("connected", connected)
        }
        devicesArray.pushMap(item)
      }
    }

    val payload = Arguments.createMap().apply {
      putBoolean("supported", true)
      putBoolean("enabled", enabled)
      putArray("devices", devicesArray)
    }
    promise.resolve(payload)
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter
  }
}

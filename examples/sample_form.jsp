<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="hu" uri="/WEB-INF/tlds/hu.tld" %>
<%@ taglib prefix="formulario" uri="/WEB-INF/tlds/formulario.tld" %>

<!DOCTYPE html>
<html>
<head>
    <title>Patient Assessment Form</title>
</head>
<body>

<!-- Hidden form metadata -->
<input type="hidden" name="_tablaForm" value="doc_frm_PATASS">
<input type="hidden" name="_mode" value="edit">
<input type="hidden" name="numerohc" value="">

<!-- Form Header -->
<header class="title">
    <hu:msg texto="Patient Assessment Form"/>
</header>

<form id="mainForm">

    <!-- Date Field -->
    <div class="field-group">
        <label for="FECHA_EVAL">
            <hu:msg texto="Evaluation Date"/>
        </label>
        <hu-date data-id="FECHA_EVAL"/>
    </div>

    <!-- Text Input -->
    <div class="field-group">
        <label for="NOMBRE_PAC">
            <hu:msg texto="Patient Name"/>
        </label>
        <input type="text" name="NOMBRE_PAC" id="NOMBRE_PAC" maxlength="200"/>
    </div>

    <!-- Dropdown with Dictionary -->
    <div class="field-group">
        <label for="ESTADO_CIVIL">
            <hu:msg texto="Marital Status"/>
        </label>
        <formulario:selectDiccionario name="ESTADO_CIVIL" diccionario="DICT_ESTADO_CIVIL"/>
    </div>

    <!-- Another Dropdown -->
    <div class="field-group">
        <label for="NIVEL_DOLOR">
            <hu:msg texto="Pain Level"/>
        </label>
        <formulario:selectDiccionario name="NIVEL_DOLOR" diccionario="DICT_DOLOR"/>
    </div>

    <!-- Multi-select Field -->
    <div class="field-group">
        <label for="SINTOMAS">
            <hu:msg texto="Symptoms"/>
        </label>
        <formulario:selectDiccionarioMultiple name="SINTOMAS" diccionario="DICT_SINTOMAS"/>
    </div>

    <!-- Checkbox -->
    <div class="field-group">
        <label for="CONSENTIMIENTO">
            <hu:msg texto="Patient Consent"/>
        </label>
        <input type="checkbox" name="CONSENTIMIENTO" id="CONSENTIMIENTO"/>
    </div>

    <!-- Text Area (parsed as text) -->
    <div class="field-group">
        <label for="OBSERVACIONES">
            <hu:msg texto="Observations"/>
        </label>
        <input type="text" name="OBSERVACIONES" id="OBSERVACIONES"/>
    </div>

    <!-- Another Date -->
    <div class="field-group">
        <label for="FECHA_PROX">
            <hu:msg texto="Next Appointment"/>
        </label>
        <hu-date data-id="FECHA_PROX"/>
    </div>

    <!-- Grid Analysis Button (triggers hasGridAnalysis = true) -->
    <button type="button" id="btnAnalisisRejilla">
        <hu:msg texto="Grid Analysis"/>
    </button>

</form>

<!-- Legend Section -->
<span id="leyenda">
    <b><hu:msg texto="0-3:"/></b><hu:msg texto="No pain"/>
    <br>
    <b><hu:msg texto="4-6:"/></b><hu:msg texto="Moderate pain"/>
    <br>
    <b><hu:msg texto="7-10:"/></b><hu:msg texto="Severe pain"/>
</span>

</body>
</html>

